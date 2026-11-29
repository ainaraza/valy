import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { QuestionPipeline } from '../data/question-pipeline';
import { RankReason, Source } from '../data/rag.models';
import { citedIndexes } from '../markdown.pipe';
import { PipelineSteps } from './pipeline-steps';
import { SimilarityGraph } from './similarity-graph';
import { VectorHeatmap } from './vector-heatmap';

const REASON_LABELS: Record<RankReason, string> = {
  selected: 'selected',
  below_min_score: 'below min score',
  beyond_top_k: 'beyond top K',
};

/**
 * Explanation of an answer: the six steps that produced it, read-only, with
 * what each one received and returned.
 */
@Component({
  selector: 'site-question-steps',
  imports: [DecimalPipe, MatButtonModule, PipelineSteps, SimilarityGraph, VectorHeatmap],
  templateUrl: './question-steps.html',
  styleUrl: './question-steps.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionSteps {
  readonly pipeline = input.required<QuestionPipeline>();

  protected readonly selectedStep = signal<string | null>(null);
  /** Chunk shown in the similarity and ranking views. */
  protected readonly activeChunkId = signal<string | null>(null);
  protected readonly showAllValues = signal(false);

  protected readonly reasonLabels = REASON_LABELS;

  protected readonly activePoint = computed(() => {
    const id = this.activeChunkId();
    return id ? (this.pipeline().pointsById().get(id) ?? null) : null;
  });

  /** Sources of the prompt, the cited ones first. */
  protected readonly answerSources = computed(() => {
    const pipeline = this.pipeline();
    const cited = citedIndexes(pipeline.answer()?.answer ?? '');
    return (pipeline.prompt()?.sources ?? [])
      .map((source: Source) => ({ source, cited: cited.has(source.index) }))
      .sort((a, b) => Number(b.cited) - Number(a.cited) || a.source.index - b.source.index);
  });

  protected formatValues(values: number[]): string {
    return values.map((v) => v.toFixed(4)).join(', ');
  }

  protected percent(score: number): string {
    return `${(score * 100).toFixed(1)}%`;
  }

  protected barWidth(score: number): number {
    return Math.max(0, Math.min(100, score * 100));
  }
}
