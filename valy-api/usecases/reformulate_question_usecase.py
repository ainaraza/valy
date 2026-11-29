"""Detailed mode, question step 1: rewrite the question for the search."""

import time

from core.config import settings
from schemas.chat_schema import ReformulateQuestionRequest, ReformulationData
from services.llm_service import LlmService

REFORMULATION_INSTRUCTIONS = """\
You rewrite a user's question into a search query for a semantic search over \
document excerpts.

Rules:
- Keep the meaning and the language of the question.
- Make it explicit and self-contained: expand abbreviations, name the subject, \
add the key terms and their common synonyms.
- Remove politeness and filler words.
- Return only the rewritten query, on one line, without quotes or comments.
"""


class ReformulateQuestionUsecase:
    """Ask the LLM to rewrite the question into a better search query."""

    def __init__(self, llm_service: LlmService) -> None:
        self.llm_service = llm_service

    async def execute(self, request: ReformulateQuestionRequest) -> ReformulationData:
        start = time.perf_counter()
        question = request.question.strip()
        prompt = f"Question: {question}"

        generation = await self.llm_service.generate(REFORMULATION_INSTRUCTIONS, prompt)

        return ReformulationData(
            original=question,
            reformulated=generation.text.strip().strip('"'),
            instructions=REFORMULATION_INSTRUCTIONS,
            input=prompt,
            model=settings.openai_chat_model,
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
