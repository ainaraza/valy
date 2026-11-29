"""Pydantic models of the document context.

``*Request`` models are the input contract of a usecase; the remaining models
describe the data a usecase or a service returns.
"""

import math
from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from schemas.chat_schema import KeywordTermData

_VECTOR_PREVIEW_SIZE = 8


class DocumentStatus(str, Enum):
    """Lifecycle of a document, from upload to searchable.

    ``pending`` and ``processing`` belong to the automatic processing; the
    detailed mode walks through ``uploaded``, ``converted``, ``chunked`` and
    ``embedded``, one manual step at a time. Both end in ``ready``.
    """

    PENDING = "pending"
    PROCESSING = "processing"
    UPLOADED = "uploaded"
    CONVERTED = "converted"
    CHUNKED = "chunked"
    EMBEDDED = "embedded"
    READY = "ready"
    FAILED = "failed"


class UploadDocumentRequest(BaseModel):
    """Input of the "upload a document" usecase.

    ``detailed`` leaves the processing to the manual steps instead of
    running it in the background.
    """

    filename: str
    content_type: str
    content: bytes
    detailed: bool = False


class GetDocumentRequest(BaseModel):
    """Input of the "get a document by id" usecase."""

    document_id: UUID


class DeleteDocumentRequest(BaseModel):
    """Input of the "delete a document" usecase."""

    document_id: UUID


class DocumentStepRequest(BaseModel):
    """Input of a usecase running or reading the steps of one document."""

    document_id: UUID


class GetChunkVectorRequest(BaseModel):
    """Input of the "get the vector of a chunk" usecase."""

    document_id: UUID
    chunk_index: int = Field(ge=0)


class DocumentData(BaseModel):
    """A document, as exposed by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    filename: str
    content_type: str
    size_bytes: int
    status: DocumentStatus
    error: str | None
    chunk_count: int
    created_at: datetime


ChunkMethod = Literal["section", "paragraphs", "token_window"]


class ChunkData(BaseModel):
    """A piece of a document produced by the chunking, before embedding.

    ``start_char`` and ``end_char`` locate the chunk in the Markdown, once
    its line endings are normalised to ``\\n`` (``content`` is exactly that
    slice). ``method`` tells how it was cut: a whole ``section``, packed
    ``paragraphs``, or a ``token_window`` cut through a paragraph longer
    than the budget. The three are missing from chunks made before they
    existed.
    """

    chunk_index: int
    heading_path: str
    content: str
    token_count: int
    start_char: int | None = None
    end_char: int | None = None
    method: ChunkMethod | None = None


# -- Artifacts: the output of a step, stored for the next one -------------


class ChunksArtifact(BaseModel):
    """Output of the chunking step, as stored."""

    chunk_size: int
    chunk_overlap: int
    chunks: list[ChunkData]


class EmbeddedChunkData(BaseModel):
    """The vector of a chunk, and the exact text it was computed from."""

    chunk_index: int
    embedded_text: str
    values: list[float]


class VectorsArtifact(BaseModel):
    """Output of the embedding step, as stored."""

    model: str
    dimensions: int
    vectors: list[EmbeddedChunkData]


# -- Step results ----------------------------------------------------------


class ConvertStepData(BaseModel):
    """Result of the conversion to Markdown."""

    markdown: str
    character_count: int
    line_count: int
    duration_ms: int | None = None


class ChunkStepData(BaseModel):
    """Result of the chunking."""

    chunk_size: int
    chunk_overlap: int
    total_tokens: int
    chunks: list[ChunkData]
    duration_ms: int | None = None


class VectorSummaryData(BaseModel):
    """A vector, summarised: the full values are fetched one at a time."""

    chunk_index: int
    norm: float
    min: float
    max: float
    preview: list[float]

    @classmethod
    def from_values(cls, chunk_index: int, values: list[float]) -> "VectorSummaryData":
        return cls(
            chunk_index=chunk_index,
            norm=round(math.sqrt(sum(v * v for v in values)), 6),
            min=round(min(values), 6),
            max=round(max(values), 6),
            preview=[round(v, 6) for v in values[:_VECTOR_PREVIEW_SIZE]],
        )


class EmbedStepData(BaseModel):
    """Result of the embedding."""

    model: str
    dimensions: int
    vectors: list[VectorSummaryData]
    duration_ms: int | None = None


class VectorData(BaseModel):
    """The full vector of a chunk."""

    chunk_index: int
    embedded_text: str
    dimensions: int
    norm: float
    values: list[float]


class StoredChunkData(BaseModel):
    """A row of the ``chunks`` table."""

    id: UUID
    chunk_index: int
    heading_path: str
    token_count: int
    embedding_preview: list[float]


class StoreStepData(BaseModel):
    """Result of the insertion in the vector database."""

    table: str
    sql: str
    rows: list[StoredChunkData]
    duration_ms: int | None = None


class ConvertStepResultData(BaseModel):
    document: DocumentData
    step: ConvertStepData


class ChunkStepResultData(BaseModel):
    document: DocumentData
    step: ChunkStepData


class EmbedStepResultData(BaseModel):
    document: DocumentData
    step: EmbedStepData


class StoreStepResultData(BaseModel):
    document: DocumentData
    step: StoreStepData


# -- Retrieval probe: why a chunk is, or is not, given to the LLM -----------


class ProbeDocumentChunksBody(BaseModel):
    """Body of the "probe the chunks of a document" route."""

    question: str = Field(min_length=1, max_length=2000)


class ProbeDocumentChunksRequest(BaseModel):
    """Input of the "probe the chunks of a document" usecase."""

    document_id: UUID
    question: str = Field(min_length=1, max_length=2000)


ProbeReason = Literal[
    "selected",
    "below_min_score",
    "beyond_top_k",
    "not_stored",
    "document_not_ready",
    "not_embedded",
]


class ProbedChunkData(BaseModel):
    """A chunk of the probed document, and what the chat search does with it.

    ``rank`` is the position in the final (fused) order among every chunk of
    the ready documents; it is ``None`` when the chunk is not in the database
    (the score then comes from the stored vectors, when there are some, and
    there is no keyword score).
    """

    chunk_index: int
    heading_path: str
    token_count: int
    score: float | None
    rank: int | None
    reason: ProbeReason
    vector_rank: int | None = None
    keyword_score: float | None = None
    keyword_rank: int | None = None
    matched_terms: list[str] = Field(default_factory=list)
    fused_score: float | None = None


class ProbeWinnerData(BaseModel):
    """One of the closest chunks overall: what the chat search returns."""

    document_id: UUID
    filename: str
    chunk_index: int
    heading_path: str
    preview: str
    score: float
    rank: int
    selected: bool
    vector_rank: int
    keyword_rank: int | None
    matched_terms: list[str]


class ChunkProbeData(BaseModel):
    """Every chunk of a document scored against a question, as the chat
    search (normal mode) would score it."""

    question: str
    document_status: DocumentStatus
    mode: Literal["hybrid", "vector"]
    keyword_terms: list[KeywordTermData]
    top_k: int
    min_score: float
    total_count: int
    chunks: list[ProbedChunkData]
    winners: list[ProbeWinnerData]
    duration_ms: int


class DocumentStepsData(BaseModel):
    """Every step of a document, ``None`` for the steps not done yet."""

    document: DocumentData
    convert: ConvertStepData | None = None
    chunk: ChunkStepData | None = None
    embed: EmbedStepData | None = None
    store: StoreStepData | None = None
