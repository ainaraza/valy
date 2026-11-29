"""Debug a retrieval: score every chunk of one document against a question,
and tell for each one why the chat search keeps it or leaves it out."""

import math
import time
from uuid import UUID

from core.config import settings
from exceptions.common import ValidationException
from schemas.chat_schema import HybridChunkRowData
from schemas.document_schema import (
    ChunkProbeData,
    ChunksArtifact,
    DocumentStatus,
    ProbedChunkData,
    ProbeDocumentChunksRequest,
    ProbeReason,
    ProbeWinnerData,
    VectorsArtifact,
)
from services.document_service import DocumentService
from services.embedding_service import EmbeddingService
from services.storage_service import StorageService
from services.vector_store_service import VectorStoreService
from usecases.document_steps import elapsed_ms, read_chunks, read_vectors
from usecases.hybrid_ranking import FusedChunk, fuse

_PREVIEW_CHARS = 240


class ProbeDocumentChunksUsecase:
    """Score the chunks of a document the way the chat (normal mode) does:
    the raw question is embedded, every chunk of the ready documents is
    ranked by vector and, in hybrid mode, by keyword, and the selection rule
    of :mod:`usecases.hybrid_ranking` is applied.

    Unlike the chat, every chunk is ranked, not only the candidates of each
    ranking: the ranks are exact, and the selection the same in practice.
    """

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        embedding_service: EmbeddingService,
        vector_store_service: VectorStoreService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.embedding_service = embedding_service
        self.vector_store_service = vector_store_service

    async def execute(self, request: ProbeDocumentChunksRequest) -> ChunkProbeData:
        """Raises:
        NotFoundException: no document carries this id.
        ValidationException: the document is not chunked yet.
        ExternalServiceException: the question could not be embedded.
        DatabaseException: the database is unavailable.
        """
        start = time.perf_counter()
        document = await self.document_service.get_by_id(request.document_id)
        chunks = await read_chunks(self.storage_service, document.id)
        if chunks is None:
            raise ValidationException(
                "Split the document into chunks first.",
                {"document_id": str(document.id), "missing_step": "chunk"},
            )

        question = request.question.strip()
        embedding = await self.embedding_service.embed_one(question)
        mode = settings.retrieval_mode
        top_k = settings.retrieval_top_k
        min_score = settings.retrieval_min_score

        terms = (
            await self.vector_store_service.keyword_terms(question)
            if mode == "hybrid"
            else []
        )
        total, rows = await self.vector_store_service.ranked_chunks(embedding, terms)
        decisions = fuse(
            rows,
            top_k=top_k,
            min_score=min_score,
            mode=mode,
            rrf_k=settings.retrieval_rrf_k,
        )
        rows_by_id = {row.chunk_id: row for row in rows}

        if document.status == DocumentStatus.READY:
            probed = self._from_database(chunks, rows_by_id, decisions, document.id)
        else:
            # Not searchable: score the stored vectors, when there are some,
            # to show where the chunks would land once the document is ready.
            vectors = await read_vectors(self.storage_service, document.id)
            probed = self._from_vectors(chunks, vectors, embedding)

        return ChunkProbeData(
            question=question,
            document_status=document.status,
            mode=mode,
            keyword_terms=terms,
            top_k=top_k,
            min_score=min_score,
            total_count=total,
            chunks=probed,
            winners=[
                self._winner(rows_by_id[d.chunk_id], d) for d in decisions[:top_k]
            ],
            duration_ms=elapsed_ms(start),
        )

    @staticmethod
    def _winner(row: HybridChunkRowData, decision: FusedChunk) -> ProbeWinnerData:
        return ProbeWinnerData(
            document_id=row.document_id,
            filename=row.filename,
            chunk_index=row.chunk_index,
            heading_path=row.heading_path,
            preview=row.content[:_PREVIEW_CHARS],
            score=row.score,
            rank=decision.rank,
            selected=decision.selected,
            vector_rank=decision.vector_rank,
            keyword_rank=decision.keyword_rank,
            matched_terms=row.matched_terms,
        )

    @staticmethod
    def _from_database(
        chunks: ChunksArtifact,
        rows_by_id: dict[UUID, HybridChunkRowData],
        decisions: list[FusedChunk],
        document_id: UUID,
    ) -> list[ProbedChunkData]:
        by_index: dict[int, tuple[HybridChunkRowData, FusedChunk]] = {}
        for decision in decisions:
            row = rows_by_id[decision.chunk_id]
            if row.document_id == document_id:
                by_index[row.chunk_index] = (row, decision)

        probed: list[ProbedChunkData] = []
        for chunk in chunks.chunks:
            found = by_index.get(chunk.chunk_index)
            if found is None:
                probed.append(
                    ProbedChunkData(
                        chunk_index=chunk.chunk_index,
                        heading_path=chunk.heading_path,
                        token_count=chunk.token_count,
                        score=None,
                        rank=None,
                        reason="not_stored",
                    )
                )
                continue
            row, decision = found
            probed.append(
                ProbedChunkData(
                    chunk_index=chunk.chunk_index,
                    heading_path=chunk.heading_path,
                    token_count=chunk.token_count,
                    score=row.score,
                    rank=decision.rank,
                    reason=decision.reason,
                    vector_rank=decision.vector_rank,
                    keyword_score=decision.keyword_score,
                    keyword_rank=decision.keyword_rank,
                    matched_terms=row.matched_terms,
                    fused_score=decision.fused_score,
                )
            )
        return probed

    @staticmethod
    def _from_vectors(
        chunks: ChunksArtifact,
        vectors: VectorsArtifact | None,
        embedding: list[float],
    ) -> list[ProbedChunkData]:
        by_index = {} if vectors is None else {
            vector.chunk_index: vector.values for vector in vectors.vectors
        }
        probed: list[ProbedChunkData] = []
        for chunk in chunks.chunks:
            values = by_index.get(chunk.chunk_index)
            reason: ProbeReason = (
                "not_embedded" if values is None else "document_not_ready"
            )
            probed.append(
                ProbedChunkData(
                    chunk_index=chunk.chunk_index,
                    heading_path=chunk.heading_path,
                    token_count=chunk.token_count,
                    score=(
                        None if values is None else round(_cosine(embedding, values), 6)
                    ),
                    rank=None,
                    reason=reason,
                )
            )
        return probed


def _cosine(a: list[float], b: list[float]) -> float:
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return 0.0 if norm == 0 else sum(x * y for x, y in zip(a, b)) / norm
