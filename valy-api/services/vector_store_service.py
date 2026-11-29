"""Vector store service.

Stores the chunks of a document with their embedding, and runs the
similarity search, on PostgreSQL with pgvector. Swapping the vector database
means replacing this service only.
"""

import logging
import uuid
from uuid import UUID

from sqlalchemy import delete, func, select

from core.database import db_session
from models.document_model import ChunkModel, DocumentModel
from schemas.chat_schema import RetrievedChunkData, ScoredChunkData
from schemas.document_schema import ChunkData, DocumentStatus, StoredChunkData

logger = logging.getLogger(__name__)

_EMBEDDING_PREVIEW_SIZE = 4
_SQL_PREVIEW_ROWS = 3


class VectorStoreService:
    """Write and search the chunks of the documents."""

    table_name = ChunkModel.__tablename__

    async def replace_chunks(
        self,
        document_id: UUID,
        chunks: list[ChunkData],
        embeddings: list[list[float]],
    ) -> list[StoredChunkData]:
        """Store the chunks of a document, replacing any previous ones, and
        return the inserted rows."""
        models = [
            ChunkModel(
                id=uuid.uuid4(),
                document_id=document_id,
                chunk_index=chunk.chunk_index,
                heading_path=chunk.heading_path,
                content=chunk.content,
                token_count=chunk.token_count,
                embedding=embedding,
            )
            for chunk, embedding in zip(chunks, embeddings, strict=True)
        ]
        async with db_session() as session:
            await session.execute(
                delete(ChunkModel).where(ChunkModel.document_id == document_id)
            )
            session.add_all(models)
            await session.commit()

        logger.info(
            "Chunks stored",
            extra={"document_id": str(document_id), "chunk_count": len(chunks)},
        )
        return [
            self._stored(
                model.id,
                model.chunk_index,
                model.heading_path,
                model.token_count,
                embedding,
            )
            for model, embedding in zip(models, embeddings, strict=True)
        ]

    async def list_chunks(self, document_id: UUID) -> list[StoredChunkData]:
        """Return the stored rows of a document, in reading order."""
        query = (
            select(
                ChunkModel.id,
                ChunkModel.chunk_index,
                ChunkModel.heading_path,
                ChunkModel.token_count,
                ChunkModel.embedding,
            )
            .where(ChunkModel.document_id == document_id)
            .order_by(ChunkModel.chunk_index)
        )
        async with db_session() as session:
            rows = (await session.execute(query)).all()
        return [self._stored(*row) for row in rows]

    def describe_replace(
        self, document_id: UUID, rows: list[StoredChunkData]
    ) -> str:
        """Return a readable form of the SQL run by :meth:`replace_chunks`.

        Values are abbreviated: it is meant to be read, not executed.
        """
        values = [
            f"  ('{row.id}', '{document_id}', {row.chunk_index}, "
            f"'{row.heading_path[:40]}', '<content>', {row.token_count}, "
            f"'[{', '.join(f'{v:.4f}' for v in row.embedding_preview)}, …]')"
            for row in rows[:_SQL_PREVIEW_ROWS]
        ]
        if len(rows) > _SQL_PREVIEW_ROWS:
            values.append(f"  -- … {len(rows) - _SQL_PREVIEW_ROWS} more rows")
        return (
            f"DELETE FROM {self.table_name} WHERE document_id = '{document_id}';\n\n"
            f"INSERT INTO {self.table_name}\n"
            "  (id, document_id, chunk_index, heading_path, content, "
            "token_count, embedding)\n"
            "VALUES\n" + ",\n".join(values) + ";"
        )

    async def search(
        self,
        embedding: list[float],
        top_k: int,
        min_score: float,
        document_ids: list[UUID] | None = None,
    ) -> list[RetrievedChunkData]:
        """Return the chunks closest to ``embedding``, best first.

        The score is the cosine similarity; chunks under ``min_score`` and
        chunks of documents that are not ready are left out.
        """
        distance = ChunkModel.embedding.cosine_distance(embedding)
        query = (
            select(ChunkModel, DocumentModel.filename, distance.label("distance"))
            .join(DocumentModel, DocumentModel.id == ChunkModel.document_id)
            .where(DocumentModel.status == DocumentStatus.READY.value)
            .where(distance <= 1 - min_score)
            .order_by(distance)
            .limit(top_k)
        )
        if document_ids:
            query = query.where(ChunkModel.document_id.in_(document_ids))

        async with db_session() as session:
            rows = (await session.execute(query)).all()

        return [
            RetrievedChunkData(
                document_id=chunk.document_id,
                filename=filename,
                heading_path=chunk.heading_path,
                content=chunk.content,
                score=round(1 - row_distance, 4),
            )
            for chunk, filename, row_distance in rows
        ]

    async def score_all(
        self,
        embedding: list[float],
        limit: int,
        document_ids: list[UUID] | None = None,
    ) -> tuple[int, list[ScoredChunkData]]:
        """Score every chunk of the ready documents against ``embedding``.

        Returns the number of chunks in scope, and the ``limit`` best of them
        with their own vector, best first.
        """
        distance = ChunkModel.embedding.cosine_distance(embedding)
        scope = (
            select(ChunkModel, DocumentModel.filename, distance.label("distance"))
            .join(DocumentModel, DocumentModel.id == ChunkModel.document_id)
            .where(DocumentModel.status == DocumentStatus.READY.value)
        )
        if document_ids:
            scope = scope.where(ChunkModel.document_id.in_(document_ids))
        count_query = select(func.count()).select_from(scope.subquery())

        async with db_session() as session:
            total = (await session.execute(count_query)).scalar_one()
            rows = (
                await session.execute(scope.order_by(distance).limit(limit))
            ).all()

        return total, [
            ScoredChunkData(
                chunk_id=chunk.id,
                document_id=chunk.document_id,
                filename=filename,
                chunk_index=chunk.chunk_index,
                heading_path=chunk.heading_path,
                content=chunk.content,
                token_count=chunk.token_count,
                score=round(1 - row_distance, 6),
                embedding=[float(v) for v in chunk.embedding],
            )
            for chunk, filename, row_distance in rows
        ]

    async def get_chunks(
        self, chunk_ids: list[UUID]
    ) -> dict[UUID, RetrievedChunkData]:
        """Return the chunks carrying these ids, keyed by id.

        The score is not known here: it is left at 0 for the caller to set.
        """
        if not chunk_ids:
            return {}
        query = (
            select(ChunkModel, DocumentModel.filename)
            .join(DocumentModel, DocumentModel.id == ChunkModel.document_id)
            .where(ChunkModel.id.in_(chunk_ids))
        )
        async with db_session() as session:
            rows = (await session.execute(query)).all()

        return {
            chunk.id: RetrievedChunkData(
                document_id=chunk.document_id,
                filename=filename,
                heading_path=chunk.heading_path,
                content=chunk.content,
                score=0,
            )
            for chunk, filename in rows
        }

    @staticmethod
    def _stored(
        chunk_id: UUID,
        chunk_index: int,
        heading_path: str,
        token_count: int,
        embedding,
    ) -> StoredChunkData:
        return StoredChunkData(
            id=chunk_id,
            chunk_index=chunk_index,
            heading_path=heading_path,
            token_count=token_count,
            embedding_preview=[
                round(float(v), 6) for v in embedding[:_EMBEDDING_PREVIEW_SIZE]
            ],
        )
