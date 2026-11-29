"""Chunking service.

Splits a Markdown document into chunks that fit the embedding model:

1. the document is cut into sections on its headings, each section keeping
   the path of headings above it ("Guide > Install > Linux");
2. a section that fits the token budget is one chunk; a longer one is packed
   paragraph by paragraph, with an overlap carried from one chunk to the
   next; a paragraph longer than the budget is cut on token boundaries.

Tokens are counted with the tokenizer of the OpenAI embedding models.
"""

import re
from dataclasses import dataclass, field

import tiktoken

from core.config import settings
from schemas.document_schema import ChunkData

_HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_FENCE = re.compile(r"^\s*(```|~~~)")
_PARAGRAPH_BREAK = re.compile(r"\n\s*\n")


@dataclass
class _Section:
    heading_path: str
    lines: list[str] = field(default_factory=list)

    @property
    def text(self) -> str:
        return "\n".join(self.lines).strip()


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
        pieces: list[tuple[str, str]] = []
        for section in self._sections(markdown):
            text = section.text
            if not text:
                continue
            for content in self._split_section(text):
                pieces.append((section.heading_path, content))

        return [
            ChunkData(
                chunk_index=index,
                heading_path=heading_path,
                content=content,
                token_count=self.count_tokens(content),
            )
            for index, (heading_path, content) in enumerate(pieces)
        ]

    def count_tokens(self, text: str) -> int:
        return len(self._encoding.encode(text, disallowed_special=()))

    def _sections(self, markdown: str) -> list[_Section]:
        """Cut the document on its headings, ignoring fenced code blocks."""
        headings: list[tuple[int, str]] = []
        sections = [_Section(heading_path="")]
        in_fence = False

        for line in markdown.splitlines():
            if _FENCE.match(line):
                in_fence = not in_fence
            match = None if in_fence else _HEADING.match(line)
            if match is None:
                sections[-1].lines.append(line)
                continue

            level, title = len(match.group(1)), match.group(2).strip()
            headings = [(lvl, t) for lvl, t in headings if lvl < level]
            headings.append((level, title))
            # The heading line stays in the text: it gives the chunk context.
            sections.append(
                _Section(
                    heading_path=" > ".join(t for _, t in headings), lines=[line]
                )
            )

        return sections

    def _split_section(self, text: str) -> list[str]:
        if self.count_tokens(text) <= self.chunk_size:
            return [text]

        paragraphs: list[str] = []
        for paragraph in _PARAGRAPH_BREAK.split(text):
            paragraph = paragraph.strip()
            if not paragraph:
                continue
            if self.count_tokens(paragraph) > self.chunk_size:
                paragraphs.extend(self._split_tokens(paragraph))
            else:
                paragraphs.append(paragraph)

        return self._pack(paragraphs)

    def _pack(self, paragraphs: list[str]) -> list[str]:
        """Group paragraphs into chunks, carrying an overlap between them."""
        chunks: list[str] = []
        current: list[str] = []
        current_tokens = 0

        for paragraph in paragraphs:
            tokens = self.count_tokens(paragraph)
            if current and current_tokens + tokens > self.chunk_size:
                chunks.append("\n\n".join(current))
                current, current_tokens = self._overlap(current)
                # The overlap must never prevent the next paragraph from fitting.
                if current_tokens + tokens > self.chunk_size:
                    current, current_tokens = [], 0
            current.append(paragraph)
            current_tokens += tokens

        if current:
            chunks.append("\n\n".join(current))
        return chunks

    def _overlap(self, paragraphs: list[str]) -> tuple[list[str], int]:
        """Return the trailing paragraphs that fit in the overlap budget."""
        kept: list[str] = []
        tokens = 0
        for paragraph in reversed(paragraphs):
            paragraph_tokens = self.count_tokens(paragraph)
            if tokens + paragraph_tokens > self.chunk_overlap:
                break
            kept.insert(0, paragraph)
            tokens += paragraph_tokens
        return kept, tokens

    def _split_tokens(self, text: str) -> list[str]:
        """Cut a text longer than the budget into overlapping token windows."""
        tokens = self._encoding.encode(text, disallowed_special=())
        step = self.chunk_size - self.chunk_overlap
        return [
            self._encoding.decode(tokens[start : start + self.chunk_size]).strip()
            for start in range(0, len(tokens), step)
            if start == 0 or start + self.chunk_overlap < len(tokens)
        ]
