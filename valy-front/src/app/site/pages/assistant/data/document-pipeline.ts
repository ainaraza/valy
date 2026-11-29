import { computed, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { RagApi } from './rag-api';
import {
  ChunkProbe,
  ChunkStep,
  ChunkVector,
  ConvertStep,
  DocumentStepKey,
  EmbedStep,
  PipelineStepView,
  RagDocument,
  StepStatus,
  StoreStep,
} from './rag.models';

const ORDER: readonly DocumentStepKey[] = ['convert', 'chunk', 'embed', 'store'];

/**
 * Detailed mode of a document: its four processing steps, run one at a time.
 * Each step reads what the previous one stored on the server; running a step
 * again discards the results of the steps after it.
 */
export class DocumentPipeline {
  readonly document = signal<RagDocument | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly convert = signal<ConvertStep | null>(null);
  readonly chunk = signal<ChunkStep | null>(null);
  readonly embed = signal<EmbedStep | null>(null);
  readonly store = signal<StoreStep | null>(null);

  readonly running = signal<DocumentStepKey | null>(null);
  readonly errors = signal<Partial<Record<DocumentStepKey, string>>>({});

  /** Full vectors already fetched, by chunk index. */
  readonly vectors = signal<ReadonlyMap<number, ChunkVector>>(new Map());

  readonly busy = computed(
    () =>
      this.running() !== null ||
      this.document()?.status === 'pending' ||
      this.document()?.status === 'processing',
  );

  readonly steps = computed<PipelineStepView[]>(() => {
    const doc = this.document();
    const convert = this.convert();
    const chunk = this.chunk();
    const embed = this.embed();
    const store = this.store();

    return [
      {
        key: 'upload',
        title: 'Upload',
        description: 'The original file is stored on the server.',
        status: 'done',
        static: true,
        summary: doc ? `${doc.filename} · ${formatBytes(doc.size_bytes)}` : undefined,
      },
      {
        key: 'convert',
        title: 'Convert to Markdown',
        description: 'markitdown extracts the text and its structure (headings, lists, tables).',
        status: this.status('convert'),
        durationMs: convert?.duration_ms,
        summary: convert
          ? `${convert.character_count.toLocaleString()} characters · ${convert.line_count.toLocaleString()} lines`
          : undefined,
        error: this.errors().convert,
      },
      {
        key: 'chunk',
        title: 'Split into chunks',
        description: 'Cut on the headings, then packed by paragraph up to the token budget.',
        status: this.status('chunk'),
        durationMs: chunk?.duration_ms,
        summary: chunk
          ? `${chunk.chunks.length} chunks · ${chunk.total_tokens.toLocaleString()} tokens · ` +
            `size ${chunk.chunk_size} / overlap ${chunk.chunk_overlap}`
          : undefined,
        error: this.errors().chunk,
      },
      {
        key: 'embed',
        title: 'Compute the vectors',
        description: 'Each chunk, prefixed with its headings, is turned into a vector.',
        status: this.status('embed'),
        durationMs: embed?.duration_ms,
        summary: embed
          ? `${embed.vectors.length} vectors · ${embed.dimensions} dimensions · ${embed.model}`
          : undefined,
        error: this.errors().embed,
      },
      {
        key: 'store',
        title: 'Insert in the database',
        description: 'Chunks and vectors are written to PostgreSQL (pgvector).',
        status: this.status('store'),
        durationMs: store?.duration_ms,
        summary: store ? `${store.rows.length} rows in "${store.table}" · searchable` : undefined,
        error: this.errors().store,
      },
    ];
  });

  constructor(
    private readonly api: RagApi,
    readonly documentId: string,
    /** Called whenever the server returns a new state of the document. */
    private readonly onDocument: (document: RagDocument) => void,
  ) {}

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const steps = await firstValueFrom(this.api.getDocumentSteps(this.documentId));
      this.document.set(steps.document);
      this.convert.set(steps.convert);
      this.chunk.set(steps.chunk);
      this.embed.set(steps.embed);
      this.store.set(steps.store);
    } catch (err) {
      this.loadError.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  canRun(key: DocumentStepKey): boolean {
    const status = this.status(key);
    return !this.busy() && status !== 'locked';
  }

  async run(key: DocumentStepKey): Promise<boolean> {
    if (!this.canRun(key)) return false;

    this.running.set(key);
    this.errors.update((errors) => ({ ...errors, [key]: undefined }));
    try {
      const result = await firstValueFrom(
        this.api.runDocumentStep<ConvertStep & ChunkStep & EmbedStep & StoreStep>(
          this.documentId,
          key,
        ),
      );
      this.clearAfter(key);
      this.stepSignal(key).set(result.step);
      this.document.set(result.document);
      this.onDocument(result.document);
      return true;
    } catch (err) {
      this.errors.update((errors) => ({ ...errors, [key]: errorMessage(err) }));
      return false;
    } finally {
      this.running.set(null);
    }
  }

  /** Run every step that is not done yet, stopping at the first failure. */
  async runRemaining(): Promise<void> {
    for (const key of ORDER) {
      if (this.stepSignal(key)() !== null) continue;
      if (!(await this.run(key))) return;
    }
  }

  async loadVector(chunkIndex: number): Promise<ChunkVector> {
    const cached = this.vectors().get(chunkIndex);
    if (cached) return cached;
    const vector = await firstValueFrom(this.api.getChunkVector(this.documentId, chunkIndex));
    this.vectors.update((map) => new Map(map).set(chunkIndex, vector));
    return vector;
  }

  /** Score the chunks of this document against a question (retrieval debugging). */
  probe(question: string): Promise<ChunkProbe> {
    return firstValueFrom(this.api.probeChunks(this.documentId, question));
  }

  private status(key: DocumentStepKey): StepStatus {
    if (this.running() === key) return 'running';
    if (this.errors()[key]) return 'error';
    if (this.stepSignal(key)() !== null) return 'done';
    const index = ORDER.indexOf(key);
    const previousDone = index === 0 || this.stepSignal(ORDER[index - 1])() !== null;
    return previousDone ? 'ready' : 'locked';
  }

  private clearAfter(key: DocumentStepKey): void {
    for (const next of ORDER.slice(ORDER.indexOf(key) + 1)) {
      this.stepSignal(next).set(null);
    }
    if (key === 'convert' || key === 'chunk' || key === 'embed') {
      this.vectors.set(new Map());
    }
  }

  private stepSignal(key: DocumentStepKey) {
    switch (key) {
      case 'convert':
        return this.convert;
      case 'chunk':
        return this.chunk;
      case 'embed':
        return this.embed;
      case 'store':
        return this.store;
    }
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'An unexpected error occurred.';
}
