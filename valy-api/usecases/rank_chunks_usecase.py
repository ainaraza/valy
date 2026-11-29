"""Detailed mode, question step 4: rank the chunks and keep the best."""

import time

from core.config import settings
from schemas.chat_schema import RankChunksRequest, RankedChunkData, RankingData
from usecases.hybrid_ranking import fuse


class RankChunksUsecase:
    """Order the chunks and keep the ``top_k`` best: the same rule as the
    normal mode's search (see :mod:`usecases.hybrid_ranking`)."""

    async def execute(self, request: RankChunksRequest) -> RankingData:
        start = time.perf_counter()
        top_k = request.top_k or settings.retrieval_top_k
        min_score = (
            settings.retrieval_min_score
            if request.min_score is None
            else request.min_score
        )

        decisions = fuse(
            request.candidates,
            top_k=top_k,
            min_score=min_score,
            mode=settings.retrieval_mode,
            rrf_k=settings.retrieval_rrf_k,
        )
        ranked = [
            RankedChunkData(
                chunk_id=d.chunk_id,
                score=d.score,
                rank=d.rank,
                selected=d.selected,
                reason=d.reason,
                fused_score=d.fused_score,
                vector_rank=d.vector_rank,
                keyword_score=d.keyword_score,
                keyword_rank=d.keyword_rank,
            )
            for d in decisions
        ]

        return RankingData(
            mode=settings.retrieval_mode,
            top_k=top_k,
            min_score=min_score,
            selected_count=sum(1 for d in decisions if d.selected),
            ranked=ranked,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
