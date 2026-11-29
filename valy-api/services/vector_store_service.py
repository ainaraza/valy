"""Vector store service.

Stores the chunks of a document with their embedding, and scores them
against a question, on PostgreSQL: by vector with pgvector, by keyword with
the full text index ``chunks.search_vector``. Swapping the database means
replacing this service only.
"""

import logging
import math
import uuid
from uuid import UUID

from sqlalchemy import and_, case, delete, func, literal, literal_column, or_, select
from sqlalchemy import text as text_sql
from sqlalchemy.dialects.postgresql import array

from core.database import db_session
from models.document_model import ChunkModel, DocumentModel
from schemas.chat_schema import (
    HybridChunkRowData,
    KeywordTermData,
    RetrievedChunkData,
)
from schemas.document_schema import ChunkData, DocumentStatus, StoredChunkData

logger = logging.getLogger(__name__)

_EMBEDDING_PREVIEW_SIZE = 4
_SQL_PREVIEW_ROWS = 3

# Must match the configuration of ``chunks.search_vector`` (migration 0003).
_TEXT_SEARCH_CONFIG = "french"
_MAX_KEYWORD_TERMS = 32
# Question words: not stop words for PostgreSQL, but noise for the search.
_QUESTION_WORDS = frozenset(
    {
        "quel", "quelle", "quels", "quelles", "combien", "comment",
        "pourquoi", "quand", "quoi", "lequel", "laquelle", "lesquels",
        "lesquelles", "what", "which", "who", "how", "when", "where", "why",
    }
)


def _matches(lexeme: str):
    """Condition: the chunk contains this indexed lexeme.

    The lexeme is already normalised: the ``simple`` configuration keeps it
    as it is, and ``plainto_tsquery`` accepts any text without syntax errors.
    """
    query = func.plainto_tsquery(literal_column("'simple'::regconfig"), lexeme)
    return ChunkModel.search_vector.bool_op("@@")(query)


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

    async def keyword_terms(
        self, text: str, document_ids: list[UUID] | None = None
    ) -> list[KeywordTermData]:
        """Return the words of ``text`` usable by the keyword search, with
        their weight over the chunks in scope.

        The words are parsed like the chunks (unaccented, French stemming,
        stop words dropped); question words are dropped too. The weight is
        the BM25 inverse document frequency, ln(1 + (N - df + 0.5) /
        (df + 0.5)): a word found in few chunks weighs more.
        """
        parse = text_sql(
            f"SELECT token, lexemes FROM ts_debug('{_TEXT_SEARCH_CONFIG}', "
            "f_unaccent(:text))"
        )
        async with db_session() as session:
            tokens = (await session.execute(parse, {"text": text})).all()

            words: dict[str, str] = {}
            for token, lexemes in tokens:
                word = token.strip()
                if not lexemes or word.lower() in _QUESTION_WORDS:
                    continue
                words.setdefault(lexemes[0], word)
            lexemes = list(words)[:_MAX_KEYWORD_TERMS]
            if not lexemes:
                return []

            counts = select(
                func.count(),
                *(func.count().filter(_matches(lexeme)) for lexeme in lexemes),
            )
            counts = self._in_scope(
                counts.select_from(ChunkModel).join(
                    DocumentModel, DocumentModel.id == ChunkModel.document_id
                ),
                document_ids,
            )
            total, *frequencies = (await session.execute(counts)).one()

        return [
            KeywordTermData(
                word=words[lexeme],
                lexeme=lexeme,
                document_frequency=df,
                weight=round(math.log(1 + (total - df + 0.5) / (df + 0.5)), 6),
            )
            for lexeme, df in zip(lexemes, frequencies, strict=True)
        ]

    async def ranked_chunks(
        self,
        embedding: list[float],
        terms: list[KeywordTermData],
        document_ids: list[UUID] | None = None,
        limit: int | None = None,
        with_embedding: bool = False,
    ) -> tuple[int, list[HybridChunkRowData]]:
        """Score the chunks of the ready documents against a question, by
        vector and by keyword, with their rank in each ranking.

        With ``limit``, only the candidates are returned: the ``limit`` best
        by vector, and the ``limit`` best by keyword. Returns the number of
        chunks in scope and the rows, closest by vector first.
        """
        distance = ChunkModel.embedding.cosine_distance(embedding)
        if terms:
            matches = [(term, _matches(term.lexeme)) for term in terms]
            keyword_score = sum(
                (case((match, term.weight), else_=0.0) for term, match in matches),
                start=literal(0.0),
            )
            matched_terms = func.array_remove(
                array([case((match, term.word), else_=None) for term, match in matches]),
                None,
            )
        else:
            keyword_score = literal(0.0)
            matched_terms = literal(None)

        columns = [
            ChunkModel.id.label("chunk_id"),
            ChunkModel.document_id,
            DocumentModel.filename,
            ChunkModel.chunk_index,
            ChunkModel.heading_path,
            ChunkModel.content,
            ChunkModel.token_count,
            distance.label("distance"),
            keyword_score.label("keyword_score"),
            matched_terms.label("matched_terms"),
            func.row_number().over(order_by=distance).label("vector_rank"),
            func.row_number()
            .over(order_by=(keyword_score.desc(), distance))
            .label("keyword_rank"),
        ]
        if with_embedding:
            columns.append(ChunkModel.embedding)
        ranked = self._in_scope(
            select(*columns).join(
                DocumentModel, DocumentModel.id == ChunkModel.document_id
            ),
            document_ids,
        ).subquery()

        query = select(ranked).order_by(ranked.c.vector_rank)
        if limit is not None:
            query = query.where(
                or_(
                    ranked.c.vector_rank <= limit,
                    and_(ranked.c.keyword_score > 0, ranked.c.keyword_rank <= limit),
                )
            )

        async with db_session() as session:
            total = (
                await session.execute(select(func.count()).select_from(ranked))
            ).scalar_one()
            rows = (await session.execute(query)).all()

        return total, [
            HybridChunkRowData(
                chunk_id=row.chunk_id,
                document_id=row.document_id,
                filename=row.filename,
                chunk_index=row.chunk_index,
                heading_path=row.heading_path,
                content=row.content,
                token_count=row.token_count,
                score=round(1 - row.distance, 6),
                vector_rank=row.vector_rank,
                keyword_score=round(row.keyword_score, 6),
                keyword_rank=row.keyword_rank if row.keyword_score > 0 else None,
                matched_terms=list(row.matched_terms or []),
                embedding=(
                    [float(v) for v in row.embedding] if with_embedding else None
                ),
            )
            for row in rows
        ]

    @staticmethod
    def _in_scope(query, document_ids: list[UUID] | None):
        """Restrict a query on the chunks to the ready documents in scope."""
        query = query.where(DocumentModel.status == DocumentStatus.READY.value)
        if document_ids:
            query = query.where(ChunkModel.document_id.in_(document_ids))
        return query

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
