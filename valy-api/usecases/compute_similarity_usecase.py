"""Detailed mode, question step 3: score every chunk against the question."""

import asyncio
import time

from core.config import settings
from exceptions.common import ValidationException
from schemas.chat_schema import (
    ComputeSimilarityRequest,
    SimilarityData,
    SimilarityPointData,
)
from services.projection_service import ProjectionService
from services.vector_store_service import VectorStoreService


class ComputeSimilarityUsecase:
    """Score the chunks in scope, by vector and (in hybrid mode, given the
    search text) by keyword, and place them on the similarity graph."""

    def __init__(
        self,
        vector_store_service: VectorStoreService,
        projection_service: ProjectionService,
    ) -> None:
        self.vector_store_service = vector_store_service
        self.projection_service = projection_service

    async def execute(self, request: ComputeSimilarityRequest) -> SimilarityData:
        start = time.perf_counter()
        if len(request.embedding) != settings.embedding_dimensions:
            raise ValidationException(
                "The vector of the question does not have the expected size.",
                {
                    "dimensions": len(request.embedding),
                    "expected_dimensions": settings.embedding_dimensions,
                },
            )

        document_ids = request.document_ids or None
        text = (request.text or "").strip()
        terms = (
            await self.vector_store_service.keyword_terms(text, document_ids)
            if settings.retrieval_mode == "hybrid" and text
            else []
        )
        # The best by vector and the best by keyword: a chunk found by its
        # words only is shown too.
        total, chunks = await self.vector_store_service.ranked_chunks(
            request.embedding,
            terms,
            document_ids,
            limit=settings.similarity_max_points,
            with_embedding=True,
        )
        # The projection is CPU bound: keep it off the loop.
        positions = await asyncio.to_thread(
            self.projection_service.radial_layout,
            request.embedding,
            [chunk.embedding for chunk in chunks],
            [chunk.score for chunk in chunks],
        )

        points = [
            SimilarityPointData(
                **chunk.model_dump(exclude={"embedding"}),
                distance=round(1 - chunk.score, 6),
                x=x,
                y=y,
            )
            for chunk, (x, y) in zip(chunks, positions, strict=True)
        ]
        return SimilarityData(
            metric="cosine",
            mode=settings.retrieval_mode,
            keyword_terms=terms,
            total_count=total,
            shown_count=len(points),
            top_k=settings.retrieval_top_k,
            min_score=settings.retrieval_min_score,
            points=points,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
