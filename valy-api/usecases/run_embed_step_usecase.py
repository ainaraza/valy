"""Step 3 of the processing: compute the vector of every chunk."""

import time

from core.config import settings
from exceptions.common import ValidationException
from schemas.document_schema import (
    ChunkData,
    DocumentData,
    DocumentStatus,
    DocumentStepRequest,
    EmbeddedChunkData,
    EmbedStepData,
    EmbedStepResultData,
    VectorsArtifact,
)
from services.document_service import DocumentService
from services.embedding_service import EmbeddingService
from services.storage_service import StorageService
from usecases.document_steps import (
    VECTORS_ARTIFACT,
    elapsed_ms,
    embed_step_data,
    load_for_manual_step,
    read_chunks,
)


class RunEmbedStepUsecase:
    """Embed the chunks of a document and keep the vectors."""

    def __init__(
        self,
        document_service: DocumentService,
        storage_service: StorageService,
        embedding_service: EmbeddingService,
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service
        self.embedding_service = embedding_service

    async def execute(self, request: DocumentStepRequest) -> EmbedStepResultData:
        document = await load_for_manual_step(
            self.document_service, request.document_id
        )
        step = await self.run(document)
        document = await self.document_service.set_status(
            document.id, DocumentStatus.EMBEDDED
        )
        return EmbedStepResultData(document=document, step=step)

    async def run(self, document: DocumentData) -> EmbedStepData:
        """Do the step, without touching the status of the document.

        Raises:
            ValidationException: the document is not chunked yet.
            ExternalServiceException: OpenAI is not configured or failed.
        """
        start = time.perf_counter()
        chunks = await read_chunks(self.storage_service, document.id)
        if chunks is None:
            raise ValidationException(
                "Split the document into chunks first.",
                {"document_id": str(document.id), "missing_step": "chunk"},
            )

        texts = [self.embedding_text(chunk) for chunk in chunks.chunks]
        vectors = await self.embedding_service.embed(texts)

        artifact = VectorsArtifact(
            model=settings.openai_embedding_model,
            dimensions=settings.embedding_dimensions,
            vectors=[
                EmbeddedChunkData(
                    chunk_index=chunk.chunk_index, embedded_text=text, values=values
                )
                for chunk, text, values in zip(
                    chunks.chunks, texts, vectors, strict=True
                )
            ],
        )
        await self.storage_service.save_artifact(
            document.id, VECTORS_ARTIFACT, artifact.model_dump_json()
        )
        return embed_step_data(artifact, elapsed_ms(start))

    @staticmethod
    def embedding_text(chunk: ChunkData) -> str:
        """Prefix the headings so a chunk is embedded with its context."""
        if chunk.heading_path:
            return f"{chunk.heading_path}\n\n{chunk.content}"
        return chunk.content
