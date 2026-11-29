"""Delete a document."""

from pathlib import PurePath

from schemas.document_schema import DeleteDocumentRequest
from services.document_service import DocumentService
from services.storage_service import StorageService


class DeleteDocumentUsecase:
    """Delete a document, its chunks, its stored file and its artifacts."""

    def __init__(
        self, document_service: DocumentService, storage_service: StorageService
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service

    async def execute(self, request: DeleteDocumentRequest) -> None:
        document = await self.document_service.get_by_id(request.document_id)
        extension = PurePath(document.filename).suffix.lower()

        await self.document_service.delete(document.id)
        await self.storage_service.delete(document.id, extension)
        await self.storage_service.delete_artifacts(document.id)
