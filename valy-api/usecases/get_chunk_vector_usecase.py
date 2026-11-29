"""Get the full vector of one chunk of a document."""

import math

from exceptions.common import NotFoundException
from schemas.document_schema import GetChunkVectorRequest, VectorData
from services.document_service import DocumentService
from services.storage_service import StorageService
from usecases.document_steps import read_vectors


class GetChunkVectorUsecase:
    """Return the vector computed for a chunk, and the text it came from."""

    def __init__(
        self, document_service: DocumentService, storage_service: StorageService
    ) -> None:
        self.document_service = document_service
        self.storage_service = storage_service

    async def execute(self, request: GetChunkVectorRequest) -> VectorData:
        document = await self.document_service.get_by_id(request.document_id)
        vectors = await read_vectors(self.storage_service, document.id)

        vector = next(
            (
                v
                for v in (vectors.vectors if vectors else [])
                if v.chunk_index == request.chunk_index
            ),
            None,
        )
        if vector is None:
            raise NotFoundException(
                f"No vector for chunk {request.chunk_index} of this document.",
                {
                    "document_id": str(document.id),
                    "chunk_index": request.chunk_index,
                },
            )

        return VectorData(
            chunk_index=vector.chunk_index,
            embedded_text=vector.embedded_text,
            dimensions=len(vector.values),
            norm=round(math.sqrt(sum(v * v for v in vector.values)), 6),
            values=vector.values,
        )
