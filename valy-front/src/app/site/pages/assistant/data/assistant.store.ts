import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';

import { DocumentPipeline } from './document-pipeline';
import { QuestionPipeline } from './question-pipeline';
import { RagApi } from './rag-api';
import { Exchange, RagDocument, SUPPORTED_EXTENSIONS } from './rag.models';

const POLL_INTERVAL_MS = 2000;

/**
 * State of the assistant page: the documents, the selection used to scope the
 * questions, and the conversation. Provided by the page, so it lives as long
 * as the page does.
 */
@Injectable()
export class AssistantStore {
  private readonly api = inject(RagApi);
  private readonly snackBar = inject(MatSnackBar);

  private pollTimer: ReturnType<typeof setTimeout> | undefined;
  private nextExchangeId = 1;

  readonly documents = signal<RagDocument[]>([]);
  readonly loadingDocuments = signal(true);
  readonly uploadingCount = signal(0);
  readonly selectedIds = signal<ReadonlySet<string>>(new Set());

  /** The conversation: each question with the pipeline that answers it. */
  readonly exchanges = signal<Exchange[]>([]);
  readonly asking = signal(false);
  /** Id of the exchange shown in the explain panel, if open. */
  readonly explainedId = signal<number | null>(null);
  readonly explained = computed(
    () => this.exchanges().find((e) => e.id === this.explainedId()) ?? null,
  );

  /** Detailed mode of the uploads: each processing step is run by hand. */
  readonly detailedUpload = signal(false);
  /** Let the LLM rewrite the next questions into a search query, or search them as typed. */
  readonly reformulateQuestion = signal(true);

  readonly readyDocuments = computed(() => this.documents().filter((d) => d.status === 'ready'));
  readonly processing = computed(() =>
    this.documents().some((d) => d.status === 'pending' || d.status === 'processing'),
  );
  /** Selected ids that still exist and are ready: the actual search scope. */
  readonly scopeIds = computed(() =>
    this.readyDocuments()
      .map((d) => d.id)
      .filter((id) => this.selectedIds().has(id)),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.pollTimer));
    void this.refreshDocuments();
  }

  async refreshDocuments(): Promise<void> {
    clearTimeout(this.pollTimer);
    try {
      this.documents.set(await firstValueFrom(this.api.listDocuments()));
    } catch (err) {
      this.notify(err);
    } finally {
      this.loadingDocuments.set(false);
    }
    // Keep polling while a document is being processed.
    if (this.processing()) {
      this.pollTimer = setTimeout(() => void this.refreshDocuments(), POLL_INTERVAL_MS);
    }
  }

  /** Uploads the files; returns those uploaded in detailed mode. */
  async upload(files: readonly File[]): Promise<RagDocument[]> {
    const detailed = this.detailedUpload();
    const uploaded: RagDocument[] = [];
    for (const file of files) {
      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.includes(extension)) {
        this.notify(new Error(`${file.name}: unsupported file type.`));
        continue;
      }

      this.uploadingCount.update((n) => n + 1);
      try {
        const document = await firstValueFrom(this.api.uploadDocument(file, detailed));
        this.documents.update((docs) => [document, ...docs]);
        if (detailed) uploaded.push(document);
      } catch (err) {
        this.notify(err, file.name);
      } finally {
        this.uploadingCount.update((n) => n - 1);
      }
    }
    await this.refreshDocuments();
    return uploaded;
  }

  /** The detailed mode of a document; its changes are reflected in the list. */
  pipelineOf(documentId: string): DocumentPipeline {
    return new DocumentPipeline(this.api, documentId, (document) => this.replaceDocument(document));
  }

  private replaceDocument(document: RagDocument): void {
    this.documents.update((docs) => docs.map((d) => (d.id === document.id ? document : d)));
  }

  async remove(document: RagDocument): Promise<void> {
    try {
      await firstValueFrom(this.api.deleteDocument(document.id));
      this.documents.update((docs) => docs.filter((d) => d.id !== document.id));
      this.selectedIds.update((ids) => without(ids, document.id));
    } catch (err) {
      this.notify(err, document.filename);
    }
  }

  toggleSelection(id: string): void {
    this.selectedIds.update((ids) => (ids.has(id) ? without(ids, id) : new Set(ids).add(id)));
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  /** Runs every step of the answer in a row; the steps stay for the explanation. */
  async ask(question: string): Promise<void> {
    const text = question.trim();
    if (!text || this.asking()) return;

    const pipeline = new QuestionPipeline(
      this.api,
      text,
      this.scopeIds(),
      this.reformulateQuestion(),
    );
    this.exchanges.update((list) => [
      ...list,
      { id: this.nextExchangeId++, question: text, pipeline },
    ]);

    this.asking.set(true);
    try {
      // Stops at the first failing step, whose error the pipeline keeps.
      await pipeline.runRemaining();
    } finally {
      this.asking.set(false);
    }
  }

  /** Opens the explanation of an exchange, or closes it when already open. */
  toggleExplain(id: number): void {
    this.explainedId.update((current) => (current === id ? null : id));
  }

  closeExplain(): void {
    this.explainedId.set(null);
  }

  clearConversation(): void {
    this.exchanges.set([]);
    this.explainedId.set(null);
  }

  private notify(err: unknown, context?: string): void {
    const message = errorMessage(err);
    this.snackBar.open(context ? `${context}: ${message}` : message, 'Close', {
      duration: 6000,
    });
  }
}

function without(ids: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(ids);
  next.delete(id);
  return next;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'An unexpected error occurred.';
}
