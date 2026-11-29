import type { QuestionPipeline } from './question-pipeline';

export type { ApiResponse } from '../../../core/api-error';

export type DocumentStatus =
  'pending' | 'processing' | 'uploaded' | 'converted' | 'chunked' | 'embedded' | 'ready' | 'failed';

/** Statuses of a document waiting for its next manual step (detailed mode). */
export const MANUAL_STATUSES: readonly DocumentStatus[] = [
  'uploaded',
  'converted',
  'chunked',
  'embedded',
];

export interface RagDocument {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  status: DocumentStatus;
  error: string | null;
  chunk_count: number;
  created_at: string;
}

export interface Source {
  index: number;
  document_id: string;
  filename: string;
  heading_path: string;
  content: string;
  score: number;
}

export interface Answer {
  answer: string;
  sources: Source[];
}

/**
 * A question and its answer. The answer, its sources, its error and its
 * explanation are all read from the pipeline that produced it.
 */
export interface Exchange {
  id: number;
  question: string;
  pipeline: QuestionPipeline;
}

export const SUPPORTED_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.pptx',
  '.xlsx',
  '.html',
  '.htm',
  '.txt',
  '.md',
];

// -- Detailed mode: document steps -----------------------------------------

export type ChunkMethod = 'section' | 'paragraphs' | 'token_window';

export interface Chunk {
  chunk_index: number;
  heading_path: string;
  content: string;
  token_count: number;
  /** Position in the Markdown with `
` line endings; null for chunks made before it existed. */
  start_char: number | null;
  end_char: number | null;
  method: ChunkMethod | null;
}

export interface ConvertStep {
  markdown: string;
  character_count: number;
  line_count: number;
  duration_ms: number | null;
}

export interface ChunkStep {
  chunk_size: number;
  chunk_overlap: number;
  total_tokens: number;
  chunks: Chunk[];
  duration_ms: number | null;
}

export interface VectorSummary {
  chunk_index: number;
  norm: number;
  min: number;
  max: number;
  preview: number[];
}

export interface EmbedStep {
  model: string;
  dimensions: number;
  vectors: VectorSummary[];
  duration_ms: number | null;
}

export interface ChunkVector {
  chunk_index: number;
  embedded_text: string;
  dimensions: number;
  norm: number;
  values: number[];
}

export interface StoredChunk {
  id: string;
  chunk_index: number;
  heading_path: string;
  token_count: number;
  embedding_preview: number[];
}

export interface StoreStep {
  table: string;
  sql: string;
  rows: StoredChunk[];
  duration_ms: number | null;
}

export interface DocumentSteps {
  document: RagDocument;
  convert: ConvertStep | null;
  chunk: ChunkStep | null;
  embed: EmbedStep | null;
  store: StoreStep | null;
}

export type DocumentStepKey = 'convert' | 'chunk' | 'embed' | 'store';

// -- Detailed mode: retrieval probe of a document ---------------------------

export type ProbeReason =
  | 'selected'
  | 'below_min_score'
  | 'beyond_top_k'
  | 'not_stored'
  | 'document_not_ready'
  | 'not_embedded';

export interface ProbedChunk {
  chunk_index: number;
  heading_path: string;
  token_count: number;
  score: number | null;
  /** Position in the final (fused) order among every chunk of the ready documents. */
  rank: number | null;
  reason: ProbeReason;
  vector_rank: number | null;
  keyword_score: number | null;
  keyword_rank: number | null;
  matched_terms: string[];
  fused_score: number | null;
}

export interface ProbeWinner {
  document_id: string;
  filename: string;
  chunk_index: number;
  heading_path: string;
  preview: string;
  score: number;
  rank: number;
  selected: boolean;
  vector_rank: number;
  keyword_rank: number | null;
  matched_terms: string[];
}

export interface ChunkProbe {
  question: string;
  document_status: DocumentStatus;
  mode: RetrievalMode;
  keyword_terms: KeywordTerm[];
  top_k: number;
  min_score: number;
  total_count: number;
  chunks: ProbedChunk[];
  winners: ProbeWinner[];
  duration_ms: number;
}

export interface DocumentStepResult<T> {
  document: RagDocument;
  step: T;
}

// -- Detailed mode: question steps -----------------------------------------

export interface Reformulation {
  original: string;
  reformulated: string;
  instructions: string;
  input: string;
  model: string;
  duration_ms: number;
}

export interface QuestionVector {
  text: string;
  model: string;
  dimensions: number;
  norm: number;
  values: number[];
  duration_ms: number;
}

export type RetrievalMode = 'hybrid' | 'vector';

/** A word of the question used by the keyword search, and its weight (rarer = heavier). */
export interface KeywordTerm {
  word: string;
  lexeme: string;
  document_frequency: number;
  weight: number;
}

export interface SimilarityPoint {
  chunk_id: string;
  document_id: string;
  filename: string;
  chunk_index: number;
  heading_path: string;
  content: string;
  token_count: number;
  score: number;
  /** Position by cosine, 1 = closest. */
  vector_rank: number;
  keyword_score: number;
  /** Position by keyword score; null when no word matches. */
  keyword_rank: number | null;
  matched_terms: string[];
  distance: number;
  x: number;
  y: number;
}

export interface Similarity {
  metric: string;
  mode: RetrievalMode;
  keyword_terms: KeywordTerm[];
  total_count: number;
  shown_count: number;
  top_k: number;
  min_score: number;
  points: SimilarityPoint[];
  duration_ms: number;
}

export type RankReason = 'selected' | 'below_min_score' | 'beyond_top_k';

export interface RankedChunk {
  chunk_id: string;
  score: number;
  rank: number;
  selected: boolean;
  reason: RankReason;
  fused_score: number;
  vector_rank: number;
  keyword_score: number;
  keyword_rank: number | null;
}

export interface Ranking {
  mode: RetrievalMode;
  top_k: number;
  min_score: number;
  selected_count: number;
  ranked: RankedChunk[];
  duration_ms: number;
}

export interface Prompt {
  model: string;
  instructions: string;
  input: string;
  sources: Source[];
  token_count: number;
  duration_ms: number;
}

export interface GeneratedAnswer {
  answer: string;
  model: string;
  input_tokens: number | null;
  output_tokens: number | null;
  duration_ms: number;
}

// -- Step list --------------------------------------------------------------

export type StepStatus = 'locked' | 'ready' | 'running' | 'done' | 'skipped' | 'error';

/** A step as displayed by the step list. */
export interface PipelineStepView {
  key: string;
  title: string;
  description: string;
  status: StepStatus;
  durationMs?: number | null;
  /** Short result shown under the title once done. */
  summary?: string;
  error?: string | null;
  /** The step has no action of its own (the upload, already done). */
  static?: boolean;
  skippable?: boolean;
}
