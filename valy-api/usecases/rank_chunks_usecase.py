"""Detailed mode, question step 4: rank the chunks and keep the best."""

import time

from core.config import settings
from schemas.chat_schema import RankChunksRequest, RankedChunkData, RankingData


class RankChunksUsecase:
    """Sort the chunks by score, keep the ``top_k`` above ``min_score``.

    The same rule as the normal mode's search.
    """

    async def execute(self, request: RankChunksRequest) -> RankingData:
        start = time.perf_counter()
        top_k = request.top_k or settings.retrieval_top_k
        min_score = (
            settings.retrieval_min_score
            if request.min_score is None
            else request.min_score
        )

        ordered = sorted(request.candidates, key=lambda c: c.score, reverse=True)
        ranked: list[RankedChunkData] = []
        selected_count = 0
        for rank, candidate in enumerate(ordered, start=1):
            if candidate.score < min_score:
                reason = "below_min_score"
            elif selected_count >= top_k:
                reason = "beyond_top_k"
            else:
                reason = "selected"
                selected_count += 1
            ranked.append(
                RankedChunkData(
                    chunk_id=candidate.chunk_id,
                    score=candidate.score,
                    rank=rank,
                    selected=reason == "selected",
                    reason=reason,
                )
            )

        return RankingData(
            top_k=top_k,
            min_score=min_score,
            selected_count=selected_count,
            ranked=ranked,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
