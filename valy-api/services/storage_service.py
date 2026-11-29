"""Storage service.

Keeps the original uploaded files, and the artifacts of the processing steps
(the Markdown, the chunks, the vectors), so the detailed mode can run one
step at a time and show what each one produced. A local folder for now; on
AWS, an S3 implementation with the same signatures replaces it.

Files are named after the document id, never after the uploaded filename, so
a crafted filename cannot escape the storage folder.
"""

import asyncio
import logging
import shutil
from pathlib import Path
from uuid import UUID

from core.config import settings
from exceptions.common import InternalException, NotFoundException

logger = logging.getLogger(__name__)


class StorageService:
    """Save, read and delete the uploaded files."""

    def __init__(self, root: Path | None = None) -> None:
        self.root = root or Path(settings.storage_dir)

    async def save(self, document_id: UUID, extension: str, content: bytes) -> None:
        """Write the file of a document."""
        path = self._path(document_id, extension)
        try:
            await asyncio.to_thread(self._write, path, content)
        except OSError as exc:
            raise InternalException(
                "The file could not be stored.", {"document_id": str(document_id)}
            ) from exc

        logger.info(
            "File stored",
            extra={"document_id": str(document_id), "size_bytes": len(content)},
        )

    async def read(self, document_id: UUID, extension: str) -> bytes:
        """Return the content of the file of a document.

        Raises:
            NotFoundException: the file is missing.
        """
        path = self._path(document_id, extension)
        try:
            return await asyncio.to_thread(path.read_bytes)
        except FileNotFoundError as exc:
            raise NotFoundException(
                "The file of this document is missing.",
                {"document_id": str(document_id)},
            ) from exc

    async def delete(self, document_id: UUID, extension: str) -> None:
        """Remove the file of a document, if it is still there."""
        path = self._path(document_id, extension)
        await asyncio.to_thread(path.unlink, missing_ok=True)

    async def save_artifact(self, document_id: UUID, name: str, text: str) -> None:
        """Write the artifact ``name`` of a document, replacing it."""
        path = self._artifact_path(document_id, name)
        try:
            await asyncio.to_thread(self._write, path, text.encode("utf-8"))
        except OSError as exc:
            raise InternalException(
                "The result of the step could not be stored.",
                {"document_id": str(document_id), "artifact": name},
            ) from exc

    async def read_artifact(self, document_id: UUID, name: str) -> str | None:
        """Return the artifact ``name`` of a document, ``None`` if absent."""
        path = self._artifact_path(document_id, name)
        try:
            content = await asyncio.to_thread(path.read_bytes)
        except FileNotFoundError:
            return None
        return content.decode("utf-8")

    async def delete_artifact(self, document_id: UUID, name: str) -> None:
        """Remove the artifact ``name`` of a document, if it is there."""
        path = self._artifact_path(document_id, name)
        await asyncio.to_thread(path.unlink, missing_ok=True)

    async def delete_artifacts(self, document_id: UUID) -> None:
        """Remove every artifact of a document."""
        folder = self._artifact_folder(document_id)
        await asyncio.to_thread(shutil.rmtree, folder, ignore_errors=True)

    def _path(self, document_id: UUID, extension: str) -> Path:
        return self.root / f"{document_id}{extension}"

    def _artifact_folder(self, document_id: UUID) -> Path:
        return self.root / "artifacts" / str(document_id)

    def _artifact_path(self, document_id: UUID, name: str) -> Path:
        # Names are constants of the usecases, never user input.
        return self._artifact_folder(document_id) / name

    @staticmethod
    def _write(path: Path, content: bytes) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
