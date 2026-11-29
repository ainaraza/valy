"""Chunking service.

Splits a Markdown document into chunks that fit the embedding model:

1. the document is cut into sections on its headings, each section keeping
   the path of headings above it ("Guide > Install > Linux");
2. a section that fits the token budget is one chunk; a longer one is packed
   paragraph by paragraph, with an overlap carried from one chunk to the
   next; a paragraph longer than the budget is cut on token boundaries.

Every piece is handled as a span (start, end) of the text, so each chunk
records where it comes from: its content is exactly
``normalize_newlines(markdown)[start_char:end_char]``.

Tokens are counted with the tokenizer of the OpenAI embedding models.
"""

import re
from dataclasses import dataclass

import tiktoken

from core.config import settings
from schemas.document_schema import ChunkData, ChunkMethod

_HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_FENCE = re.compile(r"^\s*(```|~~~)")
_PARAGRAPH_BREAK = re.compile(r"\n\s*\n")


def normalize_newlines(text: str) -> str:
    """Return ``text`` with ``\\r\\n`` and ``\\r`` line endings turned into
    ``\\n``: the chunk offsets refer to this form of the Markdown."""
    return text.replace("\r\n", "\n").replace("\r", "\n")


@dataclass(frozen=True)
class _Span:
    start: int
    end: int
    # Produced by a cut on token boundaries, not on a paragraph break.
    windowed: bool = False


def _strip(text: str, start: int, end: int) -> tuple[int, int]:
    """Narrow ``[start, end)`` to exclude the surrounding whitespace."""
    while start < end and text[start].isspace():
        start += 1
    while end > start and text[end - 1].isspace():
        end -= 1
    return start, end


class ChunkingService:
    """Split Markdown into token bounded chunks."""

    def __init__(
        self,
        chunk_size: int = settings.chunk_size_tokens,
        chunk_overlap: int = settings.chunk_overlap_tokens,
    ) -> None:
        self.chunk_size = chunk_size
        self.chunk_overlap = min(chunk_overlap, chunk_size // 2)
        self._encoding = tiktoken.get_encoding("cl100k_base")

    def split(self, markdown: str) -> list[ChunkData]:
        """Return the chunks of a Markdown document, in reading order."""
        text = normalize_newlines(markdown)
        pieces: list[tuple[str, int, int, ChunkMethod]] = []
        for heading_path, start, end in self._sections(text):
            start, end = _strip(text, start, end)
            if start >= end:
                continue
            for piece_start, piece_end, method in self._split_section(
                text, start, end
            ):
                pieces.append((heading_path, piece_start, piece_end, method))

        return [
            ChunkData(
                chunk_index=index,
                heading_path=heading_path,
                content=text[start:end],
                token_count=self.count_tokens(text[start:end]),
                start_char=start,
                end_char=end,
                method=method,
            )
            for index, (heading_path, start, end, method) in enumerate(pieces)
        ]

    def count_tokens(self, text: str) -> int:
        return len(self._encoding.encode(text, disallowed_special=()))

    def _sections(self, text: str) -> list[tuple[str, int, int]]:
        """Cut the text on its headings, ignoring fenced code blocks.

        Returns ``(heading_path, start, end)`` per section. The heading line
        stays in its section: it gives the chunk context.
        """
        headings: list[tuple[int, str]] = []
        starts: list[tuple[str, int]] = [("", 0)]
        in_fence = False
        position = 0

        for line in text.split("\n"):
            line_start = position
            position += len(line) + 1
            if _FENCE.match(line):
                in_fence = not in_fence
            match = None if in_fence else _HEADING.match(line)
            if match is None:
                continue

            level, title = len(match.group(1)), match.group(2).strip()
            headings = [(lvl, t) for lvl, t in headings if lvl < level]
            headings.append((level, title))
            starts.append((" > ".join(t for _, t in headings), line_start))

        return [
            (
                heading_path,
                start,
                starts[index + 1][1] if index + 1 < len(starts) else len(text),
            )
            for index, (heading_path, start) in enumerate(starts)
        ]

    def _split_section(
        self, text: str, start: int, end: int
    ) -> list[tuple[int, int, ChunkMethod]]:
        if self.count_tokens(text[start:end]) <= self.chunk_size:
            return [(start, end, "section")]

        paragraphs: list[_Span] = []
        cursor = start
        # (end of a paragraph, start of the next one), the last one included.
        bounds = [
            (brk.start(), brk.end())
            for brk in _PARAGRAPH_BREAK.finditer(text, start, end)
        ]
        bounds.append((end, end))
        for paragraph_end, next_start in bounds:
            p_start, p_end = _strip(text, cursor, paragraph_end)
            cursor = next_start
            if p_start >= p_end:
                continue
            if self.count_tokens(text[p_start:p_end]) > self.chunk_size:
                paragraphs.extend(self._split_tokens(text, p_start, p_end))
            else:
                paragraphs.append(_Span(p_start, p_end))

        return self._pack(text, paragraphs)

    def _pack(
        self, text: str, paragraphs: list[_Span]
    ) -> list[tuple[int, int, ChunkMethod]]:
        """Group paragraphs into chunks, carrying an overlap between them."""
        chunks: list[tuple[int, int, ChunkMethod]] = []
        current: list[_Span] = []
        current_tokens = 0

        for paragraph in paragraphs:
            tokens = self.count_tokens(text[paragraph.start : paragraph.end])
            if current and current_tokens + tokens > self.chunk_size:
                chunks.append(self._chunk_of(current))
                current, current_tokens = self._overlap(text, current)
                # The overlap must never prevent the next paragraph from fitting.
                if current_tokens + tokens > self.chunk_size:
                    current, current_tokens = [], 0
            current.append(paragraph)
            current_tokens += tokens

        if current:
            chunks.append(self._chunk_of(current))
        return chunks

    @staticmethod
    def _chunk_of(spans: list[_Span]) -> tuple[int, int, ChunkMethod]:
        method: ChunkMethod = (
            "token_window" if any(span.windowed for span in spans) else "paragraphs"
        )
        return spans[0].start, spans[-1].end, method

    def _overlap(self, text: str, paragraphs: list[_Span]) -> tuple[list[_Span], int]:
        """Return the trailing paragraphs that fit in the overlap budget."""
        kept: list[_Span] = []
        tokens = 0
        for paragraph in reversed(paragraphs):
            paragraph_tokens = self.count_tokens(text[paragraph.start : paragraph.end])
            if tokens + paragraph_tokens > self.chunk_overlap:
                break
            kept.insert(0, paragraph)
            tokens += paragraph_tokens
        return kept, tokens

    def _split_tokens(self, text: str, start: int, end: int) -> list[_Span]:
        """Cut a span longer than the budget into overlapping token windows."""
        segment = text[start:end]
        tokens = self._encoding.encode(segment, disallowed_special=())
        decoded, offsets = self._encoding.decode_with_offsets(tokens)
        if decoded != segment:
            # Not expected for valid text; fall back to proportional offsets.
            offsets = [len(segment) * i // len(tokens) for i in range(len(tokens))]

        step = self.chunk_size - self.chunk_overlap
        spans: list[_Span] = []
        for first in range(0, len(tokens), step):
            if first != 0 and first + self.chunk_overlap >= len(tokens):
                continue
            last = first + self.chunk_size
            w_start = start + offsets[first]
            w_end = start + (offsets[last] if last < len(tokens) else len(segment))
            w_start, w_end = _strip(text, w_start, w_end)
            if w_start < w_end:
                spans.append(_Span(w_start, w_end, windowed=True))
        return spans
