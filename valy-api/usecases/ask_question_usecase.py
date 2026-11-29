"""Answer a question from the uploaded documents (RAG)."""

import logging
from uuid import UUID

from core.config import settings
from exceptions.common import DatabaseException
from schemas.chat_schema import (
    AnswerData,
    AskQuestionRequest,
    RetrievedChunkData,
    SourceData,
)
from services.embedding_service import EmbeddingService
from services.llm_service import LlmService
from services.vector_store_service import VectorStoreService
from usecases.hybrid_ranking import fuse

logger = logging.getLogger(__name__)

ANSWER_INSTRUCTIONS = """\
You are Valy's document assistant. Answer the user's question using only the \
numbered context excerpts provided with it.

Rules:
- Cite the excerpts you rely on with their number in brackets, like [1] or [2][3], \
right after the statement they support.
- If the excerpts do not contain the answer, say clearly that you could not find \
it in the uploaded documents. Never use outside knowledge and never invent facts.
- Answer in the same language as the question.
- Be concise; use Markdown (lists, bold, tables) when it makes the answer clearer.
"""


def build_prompt(question: str, sources: list[SourceData]) -> str:
    """Return the input sent to the LLM: the numbered excerpts, then the
    question."""
    if sources:
        excerpts = "\n\n".join(
            f"[{source.index}] (document: {source.filename}"
            + (f" | section: {source.heading_path}" if source.heading_path else "")
            + f")\n{source.content}"
            for source in sources
        )
    else:
        excerpts = "(no relevant excerpt was found in the uploaded documents)"

    return f"Context excerpts:\n\n{excerpts}\n\n---\n\nQuestion: {question}"


class AskQuestionUsecase:
    """Embed the question, retrieve the closest chunks, generate the answer."""

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_store_service: VectorStoreService,
        llm_service: LlmService,
    ) -> None:
        self.embedding_service = embedding_service
        self.vector_store_service = vector_store_service
        self.llm_service = llm_service

    async def execute(self, request: AskQuestionRequest) -> AnswerData:
        question = request.question.strip()

        embedding = await self.embedding_service.embed_one(question)
        try:
            chunks = await self._retrieve(
                question, embedding, request.document_ids or None
            )
        except DatabaseException as exc:
            # Degrade instead of failing: without the database, the question
            # is answered from no context, so the model says it found nothing.
            logger.warning(
                "Chunk search skipped, database unavailable",
                extra={"status_code": exc.status_code.value, "error_data": exc.data},
            )
            chunks = []
        sources = [
            SourceData(index=index, **chunk.model_dump())
            for index, chunk in enumerate(chunks, start=1)
        ]

        # Called even without sources, so the "not found" answer is written
        # in the language of the question.
        generation = await self.llm_service.generate(
            ANSWER_INSTRUCTIONS, build_prompt(question, sources)
        )

        logger.info(
            "Question answered",
            extra={
                "source_count": len(sources),
                "document_filter_count": len(request.document_ids),
            },
        )
        return AnswerData(answer=generation.text, sources=sources)

    async def _retrieve(
        self,
        question: str,
        embedding: list[float],
        document_ids: list[UUID] | None,
    ) -> list[RetrievedChunkData]:
        """Return the chunks given to the LLM, best first (see
        :mod:`usecases.hybrid_ranking` for the rule)."""
        mode = settings.retrieval_mode
        terms = (
            await self.vector_store_service.keyword_terms(question, document_ids)
            if mode == "hybrid"
            else []
        )
        _, rows = await self.vector_store_service.ranked_chunks(
            embedding,
            terms,
            document_ids,
            limit=max(settings.retrieval_candidates, settings.retrieval_top_k),
        )
        decisions = fuse(
            rows,
            top_k=settings.retrieval_top_k,
            min_score=settings.retrieval_min_score,
            mode=mode,
            rrf_k=settings.retrieval_rrf_k,
        )
        by_id = {row.chunk_id: row for row in rows}
        return [
            RetrievedChunkData(
                document_id=by_id[d.chunk_id].document_id,
                filename=by_id[d.chunk_id].filename,
                heading_path=by_id[d.chunk_id].heading_path,
                content=by_id[d.chunk_id].content,
                score=round(d.score, 4),
            )
            for d in decisions
            if d.selected
        ]
