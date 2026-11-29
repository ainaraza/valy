"""Step 2 of the processing: split the Markdown into chunks."""

import asyncio
import time

from exceptions.common import ValidationException
from schemas.document_schema import (
    ChunksArtifact,
    ChunkStepData,
    ChunkStepResultData,
    DocumentData,
    DocumentStatus,
    DocumentStepRequest,
)
from services.chunking_service import ChunkingService
from services.document_service import DocumentService
from services.storage_service import StorageService
from usecases.document_steps import (
    CHUNKS_ARTIFACT,
    MARKDOWN_ARTIFACT,
    VECTORS_ARTIFACT,
    chunk_step_data,
    elapsed_ms,
    load_for_manual_step,
)


class RunChunkStepUsecase:
    """Chunk the Markdown of a document and keep the chunks."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        chunking_service: ChunkingService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.chunking_service = chunking_service

    async def execute(self, request: DocumentStepRequest) -> ChunkStepResultData:
        document = await load_for_manual_step(
            self.document_service, request.document_id
        )
        step = await self.run(document)
        document = await self.document_service.set_status(
            document.id, DocumentStatus.CHUNKED
        )
        return ChunkStepResultData(document=document, step=step)

    async def run(self, document: DocumentData) -> ChunkStepData:
        """Do the step, without touching the status of the document.

        Raises:
            ValidationException: the document is not converted yet, or holds
                no text.
        """
        start = time.perf_counter()
        markdown = await self.storage_service.read_artifact(
            document.id, MARKDOWN_ARTIFACT
        )
        if markdown is None:
            raise ValidationException(
                "Convert the document to Markdown first.",
                {"document_id": str(document.id), "missing_step": "convert"},
            )

        # Tokenising a large document is CPU bound: keep it off the loop.
        chunks = await asyncio.to_thread(self.chunking_service.split, markdown)
        if not chunks:
            raise ValidationException(
                "No text could be extracted from the document.",
                {"document_id": str(document.id)},
            )

        artifact = ChunksArtifact(
            chunk_size=self.chunking_service.chunk_size,
            chunk_overlap=self.chunking_service.chunk_overlap,
            chunks=chunks,
        )
        await self.storage_service.save_artifact(
            document.id, CHUNKS_ARTIFACT, artifact.model_dump_json()
        )
        # The vectors were computed from the previous chunks.
        await self.storage_service.delete_artifact(document.id, VECTORS_ARTIFACT)
        return chunk_step_data(artifact, elapsed_ms(start))
