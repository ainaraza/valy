"""Document routes: upload, list, get, delete, and the processing steps of
the detailed mode."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, Path, Query, UploadFile

from core.config import settings
from responses.base import Response
from routers.dependencies import require_user
from schemas.document_schema import (
    DeleteDocumentRequest,
    DocumentStepRequest,
    GetChunkVectorRequest,
    GetDocumentRequest,
    ProbeDocumentChunksBody,
    ProbeDocumentChunksRequest,
    UploadDocumentRequest,
)
from services.chunking_service import ChunkingService
from services.conversion_service import ConversionService
from services.document_service import DocumentService
from services.embedding_service import EmbeddingService
from services.storage_service import StorageService
from services.vector_store_service import VectorStoreService
from usecases.delete_document_usecase import DeleteDocumentUsecase
from usecases.get_chunk_vector_usecase import GetChunkVectorUsecase
from usecases.get_document_steps_usecase import GetDocumentStepsUsecase
from usecases.get_document_usecase import GetDocumentUsecase
from usecases.list_documents_usecase import ListDocumentsUsecase
from usecases.probe_document_chunks_usecase import ProbeDocumentChunksUsecase
from usecases.process_document_usecase import ProcessDocumentUsecase
from usecases.run_chunk_step_usecase import RunChunkStepUsecase
from usecases.run_convert_step_usecase import RunConvertStepUsecase
from usecases.run_embed_step_usecase import RunEmbedStepUsecase
from usecases.run_store_step_usecase import RunStoreStepUsecase
from usecases.upload_document_usecase import UploadDocumentUsecase

# Every route needs a logged in, authorized user.
router = APIRouter(
    prefix="/documents", tags=["documents"], dependencies=[Depends(require_user)]
)


@router.post("")
async def upload_document(
    file: Annotated[UploadFile, File()],
    background_tasks: BackgroundTasks,
    detailed: Annotated[bool, Query()] = False,
) -> Response:
    # Read one byte past the limit: enough for the usecase to reject an
    # oversized file without loading all of it in memory.
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    request = UploadDocumentRequest(
        filename=file.filename or "",
        content_type=file.content_type or "application/octet-stream",
        content=await file.read(max_bytes + 1),
        detailed=detailed,
    )

    usecase = UploadDocumentUsecase(StorageService(), DocumentService())
    document = await usecase.execute(request)

    # In detailed mode, the steps are run one by one by the caller.
    if not detailed:
        process_usecase = ProcessDocumentUsecase(
            DocumentService(),
            StorageService(),
            ConversionService(),
            ChunkingService(),
            EmbeddingService(),
            VectorStoreService(),
        )
        background_tasks.add_task(process_usecase.execute, document.id)

    return Response(data=document.model_dump(mode="json"))


@router.get("")
async def list_documents() -> Response:
    usecase = ListDocumentsUsecase(DocumentService())
    documents = await usecase.execute()

    return Response(
        data={"documents": [doc.model_dump(mode="json") for doc in documents]}
    )


@router.get("/{document_id}")
async def get_document(document_id: Annotated[UUID, Path()]) -> Response:
    request = GetDocumentRequest(document_id=document_id)

    usecase = GetDocumentUsecase(DocumentService())
    document = await usecase.execute(request)

    return Response(data=document.model_dump(mode="json"))


@router.delete("/{document_id}")
async def delete_document(document_id: Annotated[UUID, Path()]) -> Response:
    request = DeleteDocumentRequest(document_id=document_id)

    usecase = DeleteDocumentUsecase(DocumentService(), StorageService())
    await usecase.execute(request)

    return Response(data={"id": str(document_id)})


@router.get("/{document_id}/steps")
async def get_document_steps(document_id: Annotated[UUID, Path()]) -> Response:
    request = DocumentStepRequest(document_id=document_id)

    usecase = GetDocumentStepsUsecase(
        DocumentService(), StorageService(), VectorStoreService()
    )
    steps = await usecase.execute(request)

    return Response(data=steps.model_dump(mode="json"))


@router.post("/{document_id}/steps/convert")
async def run_convert_step(document_id: Annotated[UUID, Path()]) -> Response:
    request = DocumentStepRequest(document_id=document_id)

    usecase = RunConvertStepUsecase(
        DocumentService(), StorageService(), ConversionService()
    )
    result = await usecase.execute(request)

    return Response(data=result.model_dump(mode="json"))


@router.post("/{document_id}/steps/chunk")
async def run_chunk_step(document_id: Annotated[UUID, Path()]) -> Response:
    request = DocumentStepRequest(document_id=document_id)

    usecase = RunChunkStepUsecase(
        DocumentService(), StorageService(), ChunkingService()
    )
    result = await usecase.execute(request)

    return Response(data=result.model_dump(mode="json"))


@router.post("/{document_id}/steps/embed")
async def run_embed_step(document_id: Annotated[UUID, Path()]) -> Response:
    request = DocumentStepRequest(document_id=document_id)

    usecase = RunEmbedStepUsecase(
        DocumentService(), StorageService(), EmbeddingService()
    )
    result = await usecase.execute(request)

    return Response(data=result.model_dump(mode="json"))


@router.post("/{document_id}/steps/store")
async def run_store_step(document_id: Annotated[UUID, Path()]) -> Response:
    request = DocumentStepRequest(document_id=document_id)

    usecase = RunStoreStepUsecase(
        DocumentService(), StorageService(), VectorStoreService()
    )
    result = await usecase.execute(request)

    return Response(data=result.model_dump(mode="json"))


@router.get("/{document_id}/vectors/{chunk_index}")
async def get_chunk_vector(
    document_id: Annotated[UUID, Path()],
    chunk_index: Annotated[int, Path(ge=0)],
) -> Response:
    request = GetChunkVectorRequest(document_id=document_id, chunk_index=chunk_index)

    usecase = GetChunkVectorUsecase(DocumentService(), StorageService())
    vector = await usecase.execute(request)

    return Response(data=vector.model_dump(mode="json"))


@router.post("/{document_id}/probe")
async def probe_document_chunks(
    document_id: Annotated[UUID, Path()], body: ProbeDocumentChunksBody
) -> Response:
    request = ProbeDocumentChunksRequest(document_id=document_id, question=body.question)

    usecase = ProbeDocumentChunksUsecase(
        DocumentService(), StorageService(), EmbeddingService(), VectorStoreService()
    )
    probe = await usecase.execute(request)

    return Response(data=probe.model_dump(mode="json"))
