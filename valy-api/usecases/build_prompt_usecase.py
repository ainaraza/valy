"""Detailed mode, question step 5: build the full prompt."""

import time

from core.config import settings
from exceptions.common import NotFoundException
from schemas.chat_schema import BuildPromptRequest, PromptData, SourceData
from services.chunking_service import ChunkingService
from services.vector_store_service import VectorStoreService
from usecases.ask_question_usecase import ANSWER_INSTRUCTIONS, build_prompt


class BuildPromptUsecase:
    """Assemble the instructions, the numbered excerpts and the question,
    exactly as the normal mode sends them."""

    def __init__(
        self,
        vector_store_service: VectorStoreService,
        chunking_service: ChunkingService,
    ) -> None:
        self.vector_store_service = vector_store_service
        # Its tokenizer gives an estimate of the size of the prompt.
        self.chunking_service = chunking_service

    async def execute(self, request: BuildPromptRequest) -> PromptData:
        start = time.perf_counter()
        ids = [chunk.chunk_id for chunk in request.chunks]
        found = await self.vector_store_service.get_chunks(ids)

        missing = [str(chunk_id) for chunk_id in ids if chunk_id not in found]
        if missing:
            raise NotFoundException(
                "Some selected chunks no longer exist: run the search again.",
                {"chunk_ids": missing},
            )

        sources = [
            SourceData(
                index=index,
                **found[chunk.chunk_id].model_dump(exclude={"score"}),
                score=chunk.score,
            )
            for index, chunk in enumerate(request.chunks, start=1)
        ]
        prompt = build_prompt(request.question.strip(), sources)

        return PromptData(
            model=settings.openai_chat_model,
            instructions=ANSWER_INSTRUCTIONS,
            input=prompt,
            sources=sources,
            token_count=self.chunking_service.count_tokens(ANSWER_INSTRUCTIONS)
            + self.chunking_service.count_tokens(prompt),
            duration_ms=round((time.perf_counter() - start) * 1000),
        )
