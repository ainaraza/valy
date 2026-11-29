"""Conversion service.

Turns an uploaded file into Markdown with markitdown.
"""

import asyncio
import io
import logging

from markitdown import MarkItDown, StreamInfo

from exceptions.common import ValidationException

logger = logging.getLogger(__name__)

SUPPORTED_EXTENSIONS = frozenset(
    {".pdf", ".docx", ".pptx", ".xlsx", ".html", ".htm", ".txt", ".md"}
)
_BINARY_EXTENSIONS = frozenset({".pdf", ".docx", ".pptx", ".xlsx"})
_BINARY_SIGNATURES = ("%PDF", "PK\x03\x04")


class ConversionService:
    """Convert documents to Markdown."""

    def __init__(self) -> None:
        self._markitdown = MarkItDown(enable_plugins=False)

    async def to_markdown(self, content: bytes, extension: str) -> str:
        """Return the Markdown text of a file.

        Raises:
            ValidationException: the file could not be read, or holds no text
                (a scanned PDF without a text layer, for example).
        """
        try:
            # markitdown is synchronous and CPU bound: keep it off the loop.
            markdown = await asyncio.to_thread(self._convert, content, extension)
        except Exception as exc:
            # markitdown raises a variety of parser errors for corrupt files.
            raise ValidationException(
                "The document could not be read.",
                {"extension": extension, "error_type": type(exc).__name__},
            ) from exc

        if not markdown.strip():
            raise ValidationException(
                "No text could be extracted from the document "
                "(scanned documents are not supported).",
                {"extension": extension},
            )

        logger.info(
            "Document converted",
            extra={"extension": extension, "markdown_length": len(markdown)},
        )
        return markdown

    def _convert(self, content: bytes, extension: str) -> str:
        result = self._markitdown.convert_stream(
            io.BytesIO(content), stream_info=StreamInfo(extension=extension)
        )
        text = result.text_content or ""
        # When the parser of a binary format fails, markitdown falls back to
        # reading the raw bytes as plain text: reject that instead of
        # indexing garbage.
        if extension in _BINARY_EXTENSIONS and text.lstrip().startswith(
            _BINARY_SIGNATURES
        ):
            raise ValueError("The parser fell back to the raw bytes")
        return text
