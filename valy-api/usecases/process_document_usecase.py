"""Process an uploaded document: convert, chunk, embed, store.

Runs in the background, after the upload response has been sent: there is no
caller to answer, so every failure is recorded on the document itself
(status ``failed`` and a user readable ``error``) and logged here.
"""

import logging
from uuid import UUID

from exceptions.base import AppException
from schemas.document_schema import DocumentStatus
from services.chunking_service import ChunkingService
from services.conversion_service import ConversionService
from services.document_service import DocumentService
from services.embedding_service import EmbeddingService
from services.storage_service import StorageService
from services.vector_store_service import VectorStoreService
from usecases.run_chunk_step_usecase import RunChunkStepUsecase
from usecases.run_convert_step_usecase import RunConvertStepUsecase
from usecases.run_embed_step_usecase import RunEmbedStepUsecase
from usecases.run_store_step_usecase import RunStoreStepUsecase

logger = logging.getLogger(__name__)

_GENERIC_ERROR = "An unexpected error occurred while processing the document."


class ProcessDocumentUsecase:
    """Turn a pending document into searchable chunks."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        conversion_service: ConversionService,
        chunking_service: ChunkingService,
        embedding_service: EmbeddingService,
        vector_store_service: VectorStoreService,
    ) -> None:
        self.document_service = document_service
        self.convert_step = RunConvertStepUsecase(
            document_service, storage_service, conversion_service
        )
        self.chunk_step = RunChunkStepUsecase(
            document_service, storage_service, chunking_service
        )
        self.embed_step = RunEmbedStepUsecase(
            document_service, storage_service, embedding_service
        )
        self.store_step = RunStoreStepUsecase(
            document_service, storage_service, vector_store_service
        )

    async def execute(self, document_id: UUID) -> None:
        try:
            await self._process(document_id)
        except AppException as exc:
            logger.warning(
                "Document processing failed",
                extra={
                    "document_id": str(document_id),
                    "status_code": exc.status_code.value,
                    "error_data": exc.data,
                },
            )
            await self._mark_failed(document_id, exc.message)
        except Exception:
            logger.exception(
                "Document processing crashed", extra={"document_id": str(document_id)}
            )
            await self._mark_failed(document_id, _GENERIC_ERROR)

    async def _process(self, document_id: UUID) -> None:
        document = await self.document_service.get_by_id(document_id)
        await self.document_service.set_status(document_id, DocumentStatus.PROCESSING)

        # The same steps as the detailed mode, chained.
        await self.convert_step.run(document)
        await self.chunk_step.run(document)
        await self.embed_step.run(document)
        stored = await self.store_step.run(document)

        await self.document_service.set_status(
            document_id, DocumentStatus.READY, chunk_count=len(stored.rows)
        )
        logger.info(
            "Document processed",
            extra={"document_id": str(document_id), "chunk_count": len(stored.rows)},
        )

    async def _mark_failed(self, document_id: UUID, error: str) -> None:
        try:
            await self.document_service.set_status(
                document_id, DocumentStatus.FAILED, error=error
            )
        except AppException as exc:
            # Deleted while processing, or the database is down: nothing
            # left to update.
            logger.warning(
                "Document could not be marked as failed",
                extra={"document_id": str(document_id), "reason": exc.message},
            )
