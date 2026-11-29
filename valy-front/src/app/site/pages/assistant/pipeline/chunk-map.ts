import { Chunk } from '../data/rag.models';

/** A run of the Markdown covered by the same set of chunks. */
export interface MapSegment {
  start: number;
  end: number;
  text: string;
  /** Indexes of the chunks covering this run, in reading order. */
  chunks: number[];
  /**
   * `chunk`: in one chunk; `overlap`: in several; `gap`: in no chunk, with
   * visible text (lost by the chunking); `blank`: in no chunk, whitespace only.
   */
  kind: 'chunk' | 'overlap' | 'gap' | 'blank';
  /** The chunk starting at this run, if any: the anchor to scroll to. */
  firstOf: number | null;
}

export interface ChunkMapStats {
  /** Characters other than whitespace in the Markdown. */
  visibleChars: number;
  /** Of these, the ones in no chunk. */
  lostChars: number;
  /** Runs of visible text in no chunk. */
  gapCount: number;
  /** Characters repeated in more than one chunk. */
  overlapChars: number;
  /** Share of the visible characters found in at least one chunk, 0–100. */
  coverage: number;
}

export interface ChunkMap {
  segments: MapSegment[];
  stats: ChunkMapStats;
}

/** Line endings as the server normalises them before chunking. */
export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/**
 * Lay the chunks over the Markdown they were cut from. Returns null when the
 * chunks carry no position (made before positions were recorded).
 */
export function buildChunkMap(markdown: string, chunks: readonly Chunk[]): ChunkMap | null {
  if (chunks.some((c) => c.start_char === null || c.end_char === null)) return null;

  const text = normalizeNewlines(markdown);
  const bounds = new Set<number>([0, text.length]);
  for (const c of chunks) {
    bounds.add(clamp(c.start_char!, text.length));
    bounds.add(clamp(c.end_char!, text.length));
  }
  const points = [...bounds].sort((a, b) => a - b);

  const segments: MapSegment[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (start === end) continue;
    const covering = chunks
      .filter((c) => c.start_char! <= start && c.end_char! >= end)
      .map((c) => c.chunk_index);
    const slice = text.slice(start, end);
    const kind: MapSegment['kind'] =
      covering.length > 1
        ? 'overlap'
        : covering.length === 1
          ? 'chunk'
          : slice.trim()
            ? 'gap'
            : 'blank';
    const starting = chunks.find((c) => c.start_char === start);
    segments.push({
      start,
      end,
      text: slice,
      chunks: covering,
      kind,
      firstOf: starting ? starting.chunk_index : null,
    });
  }

  const visible = (s: string) => s.replace(/\s/g, '').length;
  const visibleChars = visible(text);
  let lostChars = 0;
  let gapCount = 0;
  let overlapChars = 0;
  for (const s of segments) {
    if (s.kind === 'gap') {
      lostChars += visible(s.text);
      gapCount++;
    } else if (s.kind === 'overlap') {
      overlapChars += (s.end - s.start) * (s.chunks.length - 1);
    }
  }

  return {
    segments,
    stats: {
      visibleChars,
      lostChars,
      gapCount,
      overlapChars,
      coverage: visibleChars === 0 ? 100 : ((visibleChars - lostChars) / visibleChars) * 100,
    },
  };
}

/** Characters shared by two chunks (their overlap), 0 when they do not touch. */
export function sharedChars(a: Chunk, b: Chunk): number {
  if (a.start_char === null || a.end_char === null) return 0;
  if (b.start_char === null || b.end_char === null) return 0;
  return Math.max(0, Math.min(a.end_char, b.end_char) - Math.max(a.start_char, b.start_char));
}

/** Split a text around the case-insensitive matches of `needle`, for highlighting. */
export function highlightParts(text: string, needle: string): { text: string; match: boolean }[] {
  const query = needle.trim().toLowerCase();
  if (!query) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let cursor = 0;
  for (let at = lower.indexOf(query); at !== -1; at = lower.indexOf(query, cursor)) {
    if (at > cursor) parts.push({ text: text.slice(cursor, at), match: false });
    parts.push({ text: text.slice(at, at + query.length), match: true });
    cursor = at + query.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}
