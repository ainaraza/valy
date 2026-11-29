"""Step 4 of the processing: insert the chunks and their vectors in the
vector database."""

import time

from exceptions.common import ValidationException
from schemas.document_schema import (
    DocumentData,
    DocumentStatus,
    DocumentStepRequest,
    StoreStepData,
    StoreStepResultData,
)
from services.document_service import DocumentService
from services.storage_service import StorageService
from services.vector_store_service import VectorStoreService
from usecases.document_steps import (
    elapsed_ms,
    load_for_manual_step,
    read_chunks,
    read_vectors,
)


class RunStoreStepUsecase:
    """Store the chunks of a document: it becomes searchable."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        vector_store_service: VectorStoreService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.vector_store_service = vector_store_service

    async def execute(self, request: DocumentStepRequest) -> StoreStepResultData:
        document = await load_for_manual_step(
            self.document_service, request.document_id
        )
        step = await self.run(document)
        document = await self.document_service.set_status(
            document.id, DocumentStatus.READY, chunk_count=len(step.rows)
        )
        return StoreStepResultData(document=document, step=step)

    async def run(self, document: DocumentData) -> StoreStepData:
        """Do the step, without touching the status of the document.

        Raises:
            ValidationException: the chunks are not embedded yet.
            DatabaseException: the database is unavailable.
        """
        start = time.perf_counter()
        chunks = await read_chunks(self.storage_service, document.id)
        vectors = await read_vectors(self.storage_service, document.id)
        if chunks is None or vectors is None:
            raise ValidationException(
                "Compute the vectors of the chunks first.",
                {"document_id": str(document.id), "missing_step": "embed"},
            )
        if len(chunks.chunks) != len(vectors.vectors):
            raise ValidationException(
                "The vectors do not match the chunks: compute them again.",
                {"document_id": str(document.id), "missing_step": "embed"},
            )

        rows = await self.vector_store_service.replace_chunks(
            document.id,
            chunks.chunks,
            [vector.values for vector in vectors.vectors],
        )
        return StoreStepData(
            table=self.vector_store_service.table_name,
            sql=self.vector_store_service.describe_replace(document.id, rows),
            rows=rows,
            duration_ms=elapsed_ms(start),
        )
