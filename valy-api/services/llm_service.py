"""LLM service.

Generates text with the OpenAI chat model, through the Responses API.
"""

import logging

from openai import OpenAIError

from core.config import settings
from exceptions.common import ExternalServiceException
from schemas.chat_schema import GenerationData
from services.openai_client import get_openai_client, to_external_service_exception

logger = logging.getLogger(__name__)


class LlmService:
    """Generate answers."""

    async def generate(self, instructions: str, prompt: str) -> GenerationData:
        """Return the model's answer to ``prompt`` under ``instructions``,
        with the tokens it cost.

        Raises:
            ExternalServiceException: OpenAI is not configured, failed, or
                returned an empty answer.
        """
        client = get_openai_client()
        try:
            response = await client.responses.create(
                model=settings.openai_chat_model,
                instructions=instructions,
                input=prompt,
            )
        except OpenAIError as exc:
            raise to_external_service_exception(
                exc,
                "The AI service is unavailable, please try again later.",
                settings.openai_chat_model,
            ) from exc

        answer = (response.output_text or "").strip()
        if not answer:
            raise ExternalServiceException(
                "The AI service returned an empty answer.", {"provider": "openai"}
            )

        generation = GenerationData(
            text=answer,
            input_tokens=getattr(response.usage, "input_tokens", None),
            output_tokens=getattr(response.usage, "output_tokens", None),
        )
        logger.info(
            "Answer generated",
            extra={
                "model": settings.openai_chat_model,
                "input_tokens": generation.input_tokens,
                "output_tokens": generation.output_tokens,
            },
        )
        return generation
