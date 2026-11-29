"""Step 1 of the processing: convert the uploaded file to Markdown."""

import time

from schemas.document_schema import (
    ConvertStepData,
    ConvertStepResultData,
    DocumentData,
    DocumentStatus,
    DocumentStepRequest,
)
from services.conversion_service import ConversionService
from services.document_service import DocumentService
from services.storage_service import StorageService
from usecases.document_steps import (
    CHUNKS_ARTIFACT,
    MARKDOWN_ARTIFACT,
    VECTORS_ARTIFACT,
    convert_step_data,
    elapsed_ms,
    extension_of,
    load_for_manual_step,
)


class RunConvertStepUsecase:
    """Convert the original file and keep the Markdown."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        conversion_service: ConversionService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.conversion_service = conversion_service

    async def execute(self, request: DocumentStepRequest) -> ConvertStepResultData:
        document = await load_for_manual_step(
            self.document_service, request.document_id
        )
        step = await self.run(document)
        document = await self.document_service.set_status(
            document.id, DocumentStatus.CONVERTED
        )
        return ConvertStepResultData(document=document, step=step)

    async def run(self, document: DocumentData) -> ConvertStepData:
        """Do the step, without touching the status of the document.

        Raises:
            NotFoundException: the original file is missing.
            ValidationException: the file could not be read.
        """
        start = time.perf_counter()
        content = await self.storage_service.read(document.id, extension_of(document))
        markdown = await self.conversion_service.to_markdown(
            content, extension_of(document)
        )
        await self.storage_service.save_artifact(
            document.id, MARKDOWN_ARTIFACT, markdown
        )
        # The next steps were computed from the previous Markdown.
        await self.storage_service.delete_artifact(document.id, CHUNKS_ARTIFACT)
        await self.storage_service.delete_artifact(document.id, VECTORS_ARTIFACT)
        return convert_step_data(markdown, elapsed_ms(start))
