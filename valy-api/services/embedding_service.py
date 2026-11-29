"""Embedding service.

Turns texts into vectors with the OpenAI embedding model.
"""

import logging

from openai import OpenAIError

from core.config import settings
from services.openai_client import get_openai_client, to_external_service_exception

logger = logging.getLogger(__name__)


class EmbeddingService:
    """Compute embeddings."""

    async def embed(self, texts: list[str]) -> list[list[float]]:
        """Return one vector per text, in the same order.

        Raises:
            ExternalServiceException: OpenAI is not configured or failed.
        """
        client = get_openai_client()
        vectors: list[list[float]] = []
        batch_size = settings.embedding_batch_size

        for start in range(0, len(texts), batch_size):
            batch = texts[start : start + batch_size]
            try:
                response = await client.embeddings.create(
                    model=settings.openai_embedding_model,
                    input=batch,
                    dimensions=settings.embedding_dimensions,
                )
            except OpenAIError as exc:
                raise to_external_service_exception(
                    exc,
                    "The embedding service is unavailable, please try again later.",
                    settings.openai_embedding_model,
                ) from exc
            ordered = sorted(response.data, key=lambda item: item.index)
            vectors.extend(item.embedding for item in ordered)

        logger.info("Texts embedded", extra={"text_count": len(texts)})
        return vectors

    async def embed_one(self, text: str) -> list[float]:
        """Return the vector of a single text."""
        return (await self.embed([text]))[0]
