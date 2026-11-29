"""Shared pieces of the document processing steps.

The processing of a document is four steps: convert, chunk, embed, store.
Each one reads the artifact of the previous step and writes its own, so the
detailed mode can run them one at a time and the automatic mode can chain
them (see :class:`ProcessDocumentUsecase`).
"""

import time
from pathlib import PurePath
from uuid import UUID

from exceptions.common import ValidationException
from schemas.document_schema import (
    ChunksArtifact,
    ChunkStepData,
    ConvertStepData,
    DocumentData,
    DocumentStatus,
    EmbedStepData,
    VectorsArtifact,
    VectorSummaryData,
)
from services.document_service import DocumentService
from services.storage_service import StorageService

MARKDOWN_ARTIFACT = "markdown.md"
CHUNKS_ARTIFACT = "chunks.json"
VECTORS_ARTIFACT = "vectors.json"

_AUTOMATIC_STATUSES = frozenset({DocumentStatus.PENDING, DocumentStatus.PROCESSING})


async def load_for_manual_step(
    document_service: DocumentService, document_id: UUID
) -> DocumentData:
    """Return the document, refusing it while the automatic mode runs.

    Raises:
        NotFoundException: no document carries this id.
        ValidationException: the document is being processed automatically.
    """
    document = await document_service.get_by_id(document_id)
    if document.status in _AUTOMATIC_STATUSES:
        raise ValidationException(
            "This document is being processed automatically.",
            {"document_id": str(document_id), "status": document.status.value},
        )
    return document


def extension_of(document: DocumentData) -> str:
    return PurePath(document.filename).suffix.lower()


def elapsed_ms(start: float) -> int:
    """Milliseconds since ``start``, a ``time.perf_counter()`` value."""
    return round((time.perf_counter() - start) * 1000)


async def read_chunks(
    storage_service: StorageService, document_id: UUID
) -> ChunksArtifact | None:
    text = await storage_service.read_artifact(document_id, CHUNKS_ARTIFACT)
    return None if text is None else ChunksArtifact.model_validate_json(text)


async def read_vectors(
    storage_service: StorageService, document_id: UUID
) -> VectorsArtifact | None:
    text = await storage_service.read_artifact(document_id, VECTORS_ARTIFACT)
    return None if text is None else VectorsArtifact.model_validate_json(text)


def convert_step_data(markdown: str, duration_ms: int | None = None) -> ConvertStepData:
    return ConvertStepData(
        markdown=markdown,
        character_count=len(markdown),
        line_count=markdown.count("\n") + 1,
        duration_ms=duration_ms,
    )


def chunk_step_data(
    artifact: ChunksArtifact, duration_ms: int | None = None
) -> ChunkStepData:
    return ChunkStepData(
        chunk_size=artifact.chunk_size,
        chunk_overlap=artifact.chunk_overlap,
        total_tokens=sum(chunk.token_count for chunk in artifact.chunks),
        chunks=artifact.chunks,
        duration_ms=duration_ms,
    )


def embed_step_data(
    artifact: VectorsArtifact, duration_ms: int | None = None
) -> EmbedStepData:
    return EmbedStepData(
        model=artifact.model,
        dimensions=artifact.dimensions,
        vectors=[
            VectorSummaryData.from_values(vector.chunk_index, vector.values)
            for vector in artifact.vectors
        ],
        duration_ms=duration_ms,
    )
