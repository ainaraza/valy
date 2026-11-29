"""Detailed mode, question step 6: send the prompt to the LLM."""

import time

from core.config import settings
from schemas.chat_schema import GenerateAnswerRequest, GeneratedAnswerData
from services.llm_service import LlmService


class GenerateAnswerUsecase:
    """Generate the answer from a prompt, possibly edited by the user."""

    def __init__(self, llm_service: LlmService) -> None:
        self.llm_service = llm_service

    async def execute(self, request: GenerateAnswerRequest) -> GeneratedAnswerData:
        start = time.perf_counter()
        generation = await self.llm_service.generate(
            request.instructions, request.input
        )

        return GeneratedAnswerData(
            answer=generation.text,
            model=settings.openai_chat_model,
            input_tokens=generation.input_tokens,
            output_tokens=generation.output_tokens,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
