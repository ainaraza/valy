"""List the documents."""

import logging

from exceptions.common import DatabaseException
from schemas.document_schema import DocumentData
from services.document_service import DocumentService

logger = logging.getLogger(__name__)


class ListDocumentsUsecase:
    """Return every document, most recent first."""

    def __init__(self, document_service: DocumentService) -> None:
        self.document_service = document_service

    async def execute(self) -> list[DocumentData]:
        try:
            return await self.document_service.list_all()
        except DatabaseException as exc:
            # Degrade instead of failing: the page still loads, with no
            # document, while the database is unavailable.
            logger.warning(
                "Document list empty, database unavailable",
                extra={"status_code": exc.status_code.value, "error_data": exc.data},
            )
            return []
