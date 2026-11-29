"""Detailed mode, question step 2: compute the vector of the question."""

import math
import time

from core.config import settings
from schemas.chat_schema import EmbedQuestionRequest, QuestionVectorData
from services.embedding_service import EmbeddingService


class EmbedQuestionUsecase:
    """Embed the (possibly reformulated) question."""

    def __init__(self, embedding_service: EmbeddingService) -> None:
        self.embedding_service = embedding_service

    async def execute(self, request: EmbedQuestionRequest) -> QuestionVectorData:
        start = time.perf_counter()
        text = request.text.strip()
        values = await self.embedding_service.embed_one(text)

        return QuestionVectorData(
            text=text,
            model=settings.openai_embedding_model,
            dimensions=len(values),
            norm=round(math.sqrt(sum(v * v for v in values)), 6),
            values=values,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
