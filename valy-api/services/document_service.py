"""Document service.

Reads and writes the ``documents`` table. Chunks and their vectors are the
business of :class:`VectorStoreService`.
"""

import logging
from uuid import UUID

from sqlalchemy import select

from core.database import db_session
from exceptions.common import NotFoundException
from models.document_model import DocumentModel
from schemas.document_schema import DocumentData, DocumentStatus

logger = logging.getLogger(__name__)


class DocumentService:
    """Read and write documents."""

    async def create(
        self,
        document_id: UUID,
        filename: str,
        content_type: str,
        size_bytes: int,
        status: DocumentStatus = DocumentStatus.PENDING,
    ) -> DocumentData:
        """Register a freshly uploaded document."""
        async with db_session() as session:
            document = DocumentModel(
                id=document_id,
                filename=filename,
                content_type=content_type,
                size_bytes=size_bytes,
                status=status.value,
                chunk_count=0,
            )
            session.add(document)
            await session.commit()
            await session.refresh(document)

        logger.info("Document created", extra={"document_id": str(document_id)})
        return DocumentData.model_validate(document)

    async def list_all(self) -> list[DocumentData]:
        """Return every document, most recent first."""
        async with db_session() as session:
            result = await session.scalars(
                select(DocumentModel).order_by(DocumentModel.created_at.desc())
            )
            return [DocumentData.model_validate(doc) for doc in result.all()]

    async def get_by_id(self, document_id: UUID) -> DocumentData:
        """Return the document with this id.

        Raises:
            NotFoundException: no document carries this id.
        """
        async with db_session() as session:
            document = await session.get(DocumentModel, document_id)
            if document is None:
                raise self._not_found(document_id)
            return DocumentData.model_validate(document)

    async def set_status(
        self,
        document_id: UUID,
        status: DocumentStatus,
        error: str | None = None,
        chunk_count: int | None = None,
    ) -> DocumentData:
        """Move a document to another processing status, and return it.

        Raises:
            NotFoundException: the document was deleted in the meantime.
        """
        async with db_session() as session:
            document = await session.get(DocumentModel, document_id)
            if document is None:
                raise self._not_found(document_id)

            document.status = status.value
            document.error = error
            if chunk_count is not None:
                document.chunk_count = chunk_count
            await session.commit()
            await session.refresh(document)
            updated = DocumentData.model_validate(document)

        logger.info(
            "Document status changed",
            extra={"document_id": str(document_id), "status": status.value},
        )
        return updated

    async def delete(self, document_id: UUID) -> None:
        """Delete a document; its chunks follow through the foreign key.

        Raises:
            NotFoundException: no document carries this id.
        """
        async with db_session() as session:
            document = await session.get(DocumentModel, document_id)
            if document is None:
                raise self._not_found(document_id)
            await session.delete(document)
            await session.commit()

        logger.info("Document deleted", extra={"document_id": str(document_id)})

    @staticmethod
    def _not_found(document_id: UUID) -> NotFoundException:
        return NotFoundException(
            f"Document {document_id} not found", {"document_id": str(document_id)}
        )
