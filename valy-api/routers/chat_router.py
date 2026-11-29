"""Chat routes: questions answered from the uploaded documents, in one call
or, in detailed mode, one step at a time."""

from fastapi import APIRouter, Depends

from responses.base import Response
from routers.dependencies import require_user
from schemas.chat_schema import (
    AskQuestionRequest,
    BuildPromptRequest,
    ComputeSimilarityRequest,
    EmbedQuestionRequest,
    GenerateAnswerRequest,
    RankChunksRequest,
    ReformulateQuestionRequest,
)
from services.chunking_service import ChunkingService
from services.embedding_service import EmbeddingService
from services.llm_service import LlmService
from services.projection_service import ProjectionService
from services.vector_store_service import VectorStoreService
from usecases.ask_question_usecase import AskQuestionUsecase
from usecases.build_prompt_usecase import BuildPromptUsecase
from usecases.compute_similarity_usecase import ComputeSimilarityUsecase
from usecases.embed_question_usecase import EmbedQuestionUsecase
from usecases.generate_answer_usecase import GenerateAnswerUsecase
from usecases.rank_chunks_usecase import RankChunksUsecase
from usecases.reformulate_question_usecase import ReformulateQuestionUsecase

# Every route needs a logged in, authorized user.
router = APIRouter(
    prefix="/chat", tags=["chat"], dependencies=[Depends(require_user)]
)


@router.post("")
async def ask_question(request: AskQuestionRequest) -> Response:
    usecase = AskQuestionUsecase(
        EmbeddingService(), VectorStoreService(), LlmService()
    )
    answer = await usecase.execute(request)

    return Response(data=answer.model_dump(mode="json"))


@router.post("/steps/reformulate")
async def reformulate_question(request: ReformulateQuestionRequest) -> Response:
    usecase = ReformulateQuestionUsecase(LlmService())
    reformulation = await usecase.execute(request)

    return Response(data=reformulation.model_dump(mode="json"))


@router.post("/steps/embed")
async def embed_question(request: EmbedQuestionRequest) -> Response:
    usecase = EmbedQuestionUsecase(EmbeddingService())
    vector = await usecase.execute(request)

    return Response(data=vector.model_dump(mode="json"))


@router.post("/steps/similarity")
async def compute_similarity(request: ComputeSimilarityRequest) -> Response:
    usecase = ComputeSimilarityUsecase(VectorStoreService(), ProjectionService())
    similarity = await usecase.execute(request)

    return Response(data=similarity.model_dump(mode="json"))


@router.post("/steps/rank")
async def rank_chunks(request: RankChunksRequest) -> Response:
    usecase = RankChunksUsecase()
    ranking = await usecase.execute(request)

    return Response(data=ranking.model_dump(mode="json"))


@router.post("/steps/prompt")
async def build_prompt(request: BuildPromptRequest) -> Response:
    usecase = BuildPromptUsecase(VectorStoreService(), ChunkingService())
    prompt = await usecase.execute(request)

    return Response(data=prompt.model_dump(mode="json"))


@router.post("/steps/answer")
async def generate_answer(request: GenerateAnswerRequest) -> Response:
    usecase = GenerateAnswerUsecase(LlmService())
    answer = await usecase.execute(request)

    return Response(data=answer.model_dump(mode="json"))
