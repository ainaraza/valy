"""Shared rule of the chunk selection, used by the chat, the detailed mode's
rank step and the retrieval probe, so the three always agree.

Mode ``vector``: the chunks are ordered by cosine similarity; those under
``min_score`` are left out; the ``top_k`` first are kept.

Mode ``hybrid``: the vector ranking and the keyword ranking are fused with
Reciprocal Rank Fusion, ``1 / (k + vector_rank) + 1 / (k + keyword_rank)``
(the keyword term only when a word matches). Ranks are fused rather than
scores, because a cosine and a keyword score are on scales that cannot be
compared. A chunk is left out by ``min_score`` only when no keyword matches
it either: a strong keyword hit is never dropped for a low cosine.
"""

from dataclasses import dataclass
from typing import Literal, Protocol
from uuid import UUID

RetrievalMode = Literal["hybrid", "vector"]
Reason = Literal["selected", "below_min_score", "beyond_top_k"]


class Rankable(Protocol):
    chunk_id: UUID
    score: float
    vector_rank: int | None
    keyword_score: float
    keyword_rank: int | None


@dataclass(frozen=True)
class FusedChunk:
    """The decision on one chunk; ``rank`` is its position in the final order."""

    chunk_id: UUID
    score: float
    rank: int
    selected: bool
    reason: Reason
    fused_score: float
    vector_rank: int
    keyword_score: float
    keyword_rank: int | None


def fuse(
    candidates: list[Rankable],
    top_k: int,
    min_score: float,
    mode: RetrievalMode,
    rrf_k: int,
) -> list[FusedChunk]:
    """Order the candidates and decide which ones are kept.

    A candidate without a ``vector_rank`` is ranked by its score among the
    candidates.
    """
    by_score = sorted(candidates, key=lambda c: c.score, reverse=True)
    fallback = {c.chunk_id: position for position, c in enumerate(by_score, start=1)}

    scored = []
    for candidate in candidates:
        vector_rank = candidate.vector_rank or fallback[candidate.chunk_id]
        keyword_rank = (
            candidate.keyword_rank
            if mode == "hybrid" and candidate.keyword_score > 0
            else None
        )
        fused = 1 / (rrf_k + vector_rank)
        if keyword_rank is not None:
            fused += 1 / (rrf_k + keyword_rank)
        eligible = candidate.score >= min_score or keyword_rank is not None
        scored.append((candidate, vector_rank, keyword_rank, fused, eligible))

    # Eligible first, then by fused score (by cosine on a tie).
    scored.sort(key=lambda item: (not item[4], -item[3], -item[0].score))

    result: list[FusedChunk] = []
    selected_count = 0
    for rank, (candidate, vector_rank, keyword_rank, fused, eligible) in enumerate(
        scored, start=1
    ):
        reason: Reason
        if not eligible:
            reason = "below_min_score"
        elif selected_count >= top_k:
            reason = "beyond_top_k"
        else:
            reason = "selected"
            selected_count += 1
        result.append(
            FusedChunk(
                chunk_id=candidate.chunk_id,
                score=candidate.score,
                rank=rank,
                selected=reason == "selected",
                reason=reason,
                fused_score=round(fused, 6),
                vector_rank=vector_rank,
                keyword_score=candidate.keyword_score if keyword_rank else 0.0,
                keyword_rank=keyword_rank,
            )
        )
    return result
