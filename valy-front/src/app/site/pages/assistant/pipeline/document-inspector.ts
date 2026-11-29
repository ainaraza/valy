import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AssistantStore } from '../data/assistant.store';
import { errorMessage, formatBytes } from '../data/document-pipeline';
import { Chunk, ChunkProbe, ChunkVector, DocumentStepKey, ProbeReason } from '../data/rag.models';
import { MarkdownPipe } from '../markdown.pipe';
import { MapSegment, buildChunkMap, highlightParts, sharedChars } from './chunk-map';
import { PipelineSteps } from './pipeline-steps';
import { VectorHeatmap } from './vector-heatmap';

export interface DocumentInspectorData {
  documentId: string;
}

/** Side panel of the detailed mode of a document: its processing steps. */
@Component({
  selector: 'site-document-inspector',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MarkdownPipe,
    PipelineSteps,
    VectorHeatmap,
  ],
  templateUrl: './document-inspector.html',
  styleUrl: './document-inspector.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentInspector {
  private readonly data = inject<DocumentInspectorData>(MAT_DIALOG_DATA);
  protected readonly pipeline = inject(AssistantStore).pipelineOf(this.data.documentId);

  protected readonly selectedStep = signal<string | null>(null);
  protected readonly markdownView = signal<'rendered' | 'raw'>('rendered');
  protected readonly chunkIndex = signal(0);

  protected readonly vectorIndex = signal<number | null>(null);
  protected readonly vector = signal<ChunkVector | null>(null);
  protected readonly vectorLoading = signal(false);
  protected readonly vectorError = signal<string | null>(null);
  protected readonly showAllValues = signal(false);

  /** View of the chunk step: the list, the map over the Markdown, or the retrieval probe. */
  protected readonly chunkView = signal<'list' | 'map' | 'probe'>('list');

  protected readonly chunkMap = computed(() => {
    const markdown = this.pipeline.convert()?.markdown;
    const chunks = this.pipeline.chunk()?.chunks;
    return markdown != null && chunks ? buildChunkMap(markdown, chunks) : null;
  });

  /** The selected chunk, with what it shares with its neighbours. */
  protected readonly selectedChunk = computed(() => {
    const chunks = this.pipeline.chunk()?.chunks ?? [];
    const index = this.chunkIndex();
    const chunk = chunks[index];
    if (!chunk) return null;
    return {
      chunk,
      overlapPrevious: index > 0 ? sharedChars(chunks[index - 1], chunk) : 0,
      overlapNext: index + 1 < chunks.length ? sharedChars(chunk, chunks[index + 1]) : 0,
    };
  });

  protected readonly probeQuestion = signal('');
  protected readonly probeResult = signal<ChunkProbe | null>(null);
  protected readonly probeLoading = signal(false);
  protected readonly probeError = signal<string | null>(null);
  protected readonly probeSort = signal<'index' | 'score'>('index');
  protected readonly findText = signal('');

  /** Indexes of the chunks containing the searched text. */
  protected readonly foundIn = computed(() => {
    const needle = this.findText().trim().toLowerCase();
    const chunks = this.pipeline.chunk()?.chunks ?? [];
    if (!needle) return new Set<number>();
    return new Set(
      chunks.filter((c) => c.content.toLowerCase().includes(needle)).map((c) => c.chunk_index),
    );
  });

  /** One row per chunk: its probe result when there is one. */
  protected readonly probeRows = computed(() => {
    const chunks = this.pipeline.chunk()?.chunks ?? [];
    const probed = new Map(this.probeResult()?.chunks.map((p) => [p.chunk_index, p]) ?? []);
    const rows = chunks.map((chunk) => ({ chunk, probe: probed.get(chunk.chunk_index) ?? null }));
    if (this.probeSort() === 'score') {
      rows.sort((a, b) => (b.probe?.score ?? -2) - (a.probe?.score ?? -2));
    }
    return rows;
  });

  protected readonly selectedParts = computed(() => {
    const selected = this.selectedChunk();
    return selected ? highlightParts(selected.chunk.content, this.findText()) : [];
  });

  protected readonly reasonLabels: Record<ProbeReason, string> = {
    selected: 'Retrieved',
    below_min_score: 'Score below the minimum',
    beyond_top_k: 'Beaten by closer chunks (top k)',
    not_stored: 'Not in the database',
    document_not_ready: 'Document not searchable',
    not_embedded: 'No vector yet',
  };

  protected readonly methodLabels: Record<string, string> = {
    section: 'whole section',
    paragraphs: 'packed paragraphs',
    token_window: 'cut on token count',
  };

  protected readonly formatBytes = formatBytes;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    void this.pipeline.load().then(() => {
      // Open the result of the last step done.
      const done = this.pipeline.steps().filter((s) => s.status === 'done');
      this.selectedStep.set(done.at(-1)?.key ?? null);
    });
  }

  protected run(key: string): void {
    void this.pipeline.run(key as DocumentStepKey).then(() => this.resetSelections());
  }

  protected runRemaining(): void {
    void this.pipeline.runRemaining().then(() => {
      this.resetSelections();
      const done = this.pipeline.steps().filter((s) => s.status === 'done');
      this.selectedStep.set(done.at(-1)?.key ?? null);
    });
  }

  protected async selectVector(chunkIndex: number): Promise<void> {
    this.vectorIndex.set(chunkIndex);
    this.vector.set(null);
    this.vectorError.set(null);
    this.showAllValues.set(false);
    this.vectorLoading.set(true);
    try {
      const vector = await this.pipeline.loadVector(chunkIndex);
      // Ignore an answer that arrives after another vector was selected.
      if (this.vectorIndex() === chunkIndex) this.vector.set(vector);
    } catch (err) {
      if (this.vectorIndex() === chunkIndex) this.vectorError.set(errorMessage(err));
    } finally {
      if (this.vectorIndex() === chunkIndex) this.vectorLoading.set(false);
    }
  }

  /** Select a chunk from the map strip, and bring its text into view. */
  protected focusChunk(chunkIndex: number): void {
    this.chunkIndex.set(chunkIndex);
    this.host.nativeElement
      .querySelector(`[data-chunk-start="${chunkIndex}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  protected selectSegment(segment: MapSegment): void {
    // In an overlap, the later chunk is the one that starts there.
    const last = segment.chunks.at(-1);
    if (last !== undefined) this.chunkIndex.set(last);
  }

  protected segmentClass(segment: MapSegment): string {
    const tone = segment.chunks.length ? ` tone-${segment.chunks[0] % 3}` : '';
    return `seg seg-${segment.kind}${tone}`;
  }

  protected segmentTitle(segment: MapSegment): string {
    if (segment.kind === 'gap') return 'In no chunk: lost by the chunking';
    return segment.chunks.length ? `Chunk #${segment.chunks.join(', #')}` : '';
  }

  protected stripTitle(chunk: Chunk): string {
    const method = chunk.method ? ` · ${this.methodLabels[chunk.method]}` : '';
    return `#${chunk.chunk_index} · ${chunk.token_count} tokens${method}`;
  }

  protected async runProbe(): Promise<void> {
    const question = this.probeQuestion().trim();
    if (!question || this.probeLoading()) return;
    this.probeLoading.set(true);
    this.probeError.set(null);
    try {
      this.probeResult.set(await this.pipeline.probe(question));
    } catch (err) {
      this.probeError.set(errorMessage(err));
    } finally {
      this.probeLoading.set(false);
    }
  }

  /** The probe row of the selected chunk. */
  protected probeOf(chunkIndex: number) {
    return this.probeResult()?.chunks.find((p) => p.chunk_index === chunkIndex) ?? null;
  }

  protected percent(score: number | null): string {
    return score === null ? '—' : `${(score * 100).toFixed(1)} %`;
  }

  protected tokenRatio(tokens: number, budget: number): number {
    return Math.min(100, (tokens / budget) * 100);
  }

  protected formatValues(values: number[]): string {
    return values.map((v) => v.toFixed(4)).join(', ');
  }

  private resetSelections(): void {
    const chunks = this.pipeline.chunk()?.chunks.length ?? 0;
    if (this.chunkIndex() >= chunks) this.chunkIndex.set(0);
    // Scores were computed on the previous chunks or vectors.
    this.probeResult.set(null);
    if (!this.pipeline.embed()) {
      this.vectorIndex.set(null);
      this.vector.set(null);
    }
  }
}
