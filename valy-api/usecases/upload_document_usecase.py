"""Upload a document."""

from pathlib import PurePath
from uuid import uuid4

from core.config import settings
from exceptions.base import AppException
from exceptions.common import ValidationException
from schemas.document_schema import (
    DocumentData,
    DocumentStatus,
    UploadDocumentRequest,
)
from services.conversion_service import SUPPORTED_EXTENSIONS
from services.document_service import DocumentService
from services.storage_service import StorageService


class UploadDocumentUsecase:
    """Validate and store an uploaded file, and register it as pending.

    The processing itself (conversion, chunking, embedding) is done by
    :class:`ProcessDocumentUsecase`, scheduled by the router once this one
    returns; in detailed mode, by the manual steps instead.
    """

    def __init__(
        self, storage_service: StorageService, document_service: DocumentService
    ) -> None:
        self.storage_service = storage_service
        self.document_service = document_service

    async def execute(self, request: UploadDocumentRequest) -> DocumentData:
        filename = PurePath(request.filename).name.strip()
        extension = PurePath(filename).suffix.lower()

        if extension not in SUPPORTED_EXTENSIONS:
            raise ValidationException(
                f"Unsupported file type '{extension or 'none'}'.",
                {"supported_extensions": sorted(SUPPORTED_EXTENSIONS)},
            )
        if not request.content:
            raise ValidationException("The file is empty.", {"filename": filename})

        max_bytes = settings.max_upload_size_mb * 1024 * 1024
        if len(request.content) > max_bytes:
            raise ValidationException(
                f"The file exceeds the {settings.max_upload_size_mb} MB limit.",
                {"size_bytes": len(request.content), "max_bytes": max_bytes},
            )

        document_id = uuid4()
        await self.storage_service.save(document_id, extension, request.content)
        try:
            return await self.document_service.create(
                document_id=document_id,
                filename=filename[:255],
                content_type=request.content_type[:255],
                size_bytes=len(request.content),
                status=(
                    DocumentStatus.UPLOADED
                    if request.detailed
                    else DocumentStatus.PENDING
                ),
            )
        except AppException:
            # Do not leave an orphan file behind a failed registration.
            await self.storage_service.delete(document_id, extension)
            raise
