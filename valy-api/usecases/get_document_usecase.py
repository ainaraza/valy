"""Get a document by id."""

from schemas.document_schema import DocumentData, GetDocumentRequest
from services.document_service import DocumentService


class GetDocumentUsecase:
    """Return the document carried by the request."""

    def __init__(self, document_service: DocumentService) -> None:
        self.document_service = document_service

    async def execute(self, request: GetDocumentRequest) -> DocumentData:
        return await self.document_service.get_by_id(request.document_id)
