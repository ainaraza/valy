import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AssistantStore } from '../data/assistant.store';
import { errorMessage, formatBytes } from '../data/document-pipeline';
import { ChunkVector, DocumentStepKey } from '../data/rag.models';
import { MarkdownPipe } from '../markdown.pipe';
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
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatIconModule,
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

  protected readonly formatBytes = formatBytes;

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

  protected tokenRatio(tokens: number, budget: number): number {
    return Math.min(100, (tokens / budget) * 100);
  }

  protected formatValues(values: number[]): string {
    return values.map((v) => v.toFixed(4)).join(', ');
  }

  private resetSelections(): void {
    const chunks = this.pipeline.chunk()?.chunks.length ?? 0;
    if (this.chunkIndex() >= chunks) this.chunkIndex.set(0);
    if (!this.pipeline.embed()) {
      this.vectorIndex.set(null);
      this.vector.set(null);
    }
  }
}
