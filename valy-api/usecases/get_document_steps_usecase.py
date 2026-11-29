"""Get the result of every processing step of a document."""

from schemas.document_schema import (
    DocumentStatus,
    DocumentStepRequest,
    DocumentStepsData,
    StoreStepData,
)
from services.document_service import DocumentService
from services.storage_service import StorageService
from services.vector_store_service import VectorStoreService
from usecases.document_steps import (
    MARKDOWN_ARTIFACT,
    chunk_step_data,
    convert_step_data,
    embed_step_data,
    read_chunks,
    read_vectors,
)


class GetDocumentStepsUsecase:
    """Return what each step produced, ``None`` for the steps not done."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        vector_store_service: VectorStoreService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.vector_store_service = vector_store_service

    async def execute(self, request: DocumentStepRequest) -> DocumentStepsData:
        document = await self.document_service.get_by_id(request.document_id)
        steps = DocumentStepsData(document=document)

        markdown = await self.storage_service.read_artifact(
            document.id, MARKDOWN_ARTIFACT
        )
        if markdown is not None:
            steps.convert = convert_step_data(markdown)

        chunks = await read_chunks(self.storage_service, document.id)
        if chunks is not None:
            steps.chunk = chunk_step_data(chunks)

        vectors = await read_vectors(self.storage_service, document.id)
        if vectors is not None:
            steps.embed = embed_step_data(vectors)

        # Rows of a document that went back to an earlier step are stale.
        if document.status == DocumentStatus.READY:
            rows = await self.vector_store_service.list_chunks(document.id)
            steps.store = StoreStepData(
                table=self.vector_store_service.table_name,
                sql=self.vector_store_service.describe_replace(document.id, rows),
                rows=rows,
            )

        return steps
