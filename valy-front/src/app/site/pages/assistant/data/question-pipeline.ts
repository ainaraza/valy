import { computed, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { errorMessage } from './document-pipeline';
import { RagApi } from './rag-api';
import {
  GeneratedAnswer,
  PipelineStepView,
  Prompt,
  QuestionVector,
  Ranking,
  Reformulation,
  Similarity,
  StepStatus,
} from './rag.models';

export type QuestionStepKey = 'reformulate' | 'embed' | 'similarity' | 'rank' | 'prompt' | 'answer';

const ORDER: readonly QuestionStepKey[] = [
  'reformulate',
  'embed',
  'similarity',
  'rank',
  'prompt',
  'answer',
];

/**
 * The six steps of the answer to a question, each one a call to the API.
 * Every question runs them in a row (`runRemaining`), and keeps every
 * intermediate result so its answer can be explained afterwards.
 *
 * The server keeps no state: each step is sent the result of the previous
 * one. The editing methods (search text, rank parameters, prompt) let a step
 * be re-run with other inputs; running a step again discards the steps after
 * it. The explain panel is read-only and does not use them.
 */
export class QuestionPipeline {
  readonly reformulation = signal<Reformulation | null>(null);
  readonly reformulationSkipped = signal(false);
  /** Text that is embedded and searched: the reformulation, possibly edited. */
  readonly searchText = signal('');

  readonly vector = signal<QuestionVector | null>(null);
  readonly similarity = signal<Similarity | null>(null);

  readonly topK = signal(5);
  readonly minScore = signal(0.25);
  readonly ranking = signal<Ranking | null>(null);

  readonly prompt = signal<Prompt | null>(null);
  /** The prompt sent to the LLM, possibly edited. */
  readonly instructions = signal('');
  readonly input = signal('');
  readonly promptEdited = computed(() => {
    const prompt = this.prompt();
    return (
      !!prompt && (prompt.instructions !== this.instructions() || prompt.input !== this.input())
    );
  });

  readonly answer = signal<GeneratedAnswer | null>(null);

  readonly running = signal<QuestionStepKey | null>(null);
  readonly errors = signal<Partial<Record<QuestionStepKey, string>>>({});

  /** Similarity points, by chunk id. */
  readonly pointsById = computed(
    () => new Map((this.similarity()?.points ?? []).map((p) => [p.chunk_id, p])),
  );
  readonly selectedIds = computed(
    () => new Set((this.ranking()?.ranked ?? []).filter((r) => r.selected).map((r) => r.chunk_id)),
  );

  readonly steps = computed<PipelineStepView[]>(() => {
    const reformulation = this.reformulation();
    const vector = this.vector();
    const similarity = this.similarity();
    const ranking = this.ranking();
    const prompt = this.prompt();
    const answer = this.answer();
    const errors = this.errors();

    return [
      {
        key: 'reformulate',
        title: 'Reformulate the question',
        description: 'The LLM rewrites the question into an explicit search query.',
        status: this.reformulationSkipped() ? 'skipped' : this.status('reformulate'),
        skippable: true,
        durationMs: reformulation?.duration_ms,
        summary: this.reformulationSkipped()
          ? 'Skipped: the question is searched as typed.'
          : reformulation
            ? `“${this.searchText()}”`
            : undefined,
        error: errors.reformulate,
      },
      {
        key: 'embed',
        title: 'Vector of the question',
        description: 'The search text is turned into a vector, with the same model as the chunks.',
        status: this.status('embed'),
        durationMs: vector?.duration_ms,
        summary: vector
          ? `${vector.dimensions} dimensions · norm ${vector.norm.toFixed(3)}`
          : undefined,
        error: errors.embed,
      },
      {
        key: 'similarity',
        title: 'Similarity with the chunks',
        description:
          'Cosine similarity with every chunk, and keyword matching (rare words weigh more).',
        status: this.status('similarity'),
        durationMs: similarity?.duration_ms,
        summary: similarity
          ? `${similarity.total_count} chunks scored` +
            (similarity.points.length
              ? ` · best ${(similarity.points[0].score * 100).toFixed(1)}%`
              : '')
          : undefined,
        error: errors.similarity,
      },
      {
        key: 'rank',
        title: 'Rank and select the chunks',
        description:
          'Vector and keyword rankings fused (RRF); keep the top K, dropping low scores without keywords.',
        status: this.status('rank'),
        durationMs: ranking?.duration_ms,
        summary: ranking
          ? `${ranking.selected_count} selected (top ${ranking.top_k}, score ≥ ${ranking.min_score})`
          : undefined,
        error: errors.rank,
      },
      {
        key: 'prompt',
        title: 'Build the prompt',
        description: 'Instructions, numbered excerpts and the question, as sent to the LLM.',
        status: this.status('prompt'),
        durationMs: prompt?.duration_ms,
        summary: prompt
          ? `≈ ${prompt.token_count.toLocaleString()} tokens · ${prompt.sources.length} excerpts` +
            (this.promptEdited() ? ' · edited' : '')
          : undefined,
        error: errors.prompt,
      },
      {
        key: 'answer',
        title: 'Generate the answer',
        description: 'The LLM answers from the excerpts only, citing them.',
        status: this.status('answer'),
        durationMs: answer?.duration_ms,
        summary: answer
          ? `${answer.model} · ${answer.input_tokens ?? '?'} in / ${answer.output_tokens ?? '?'} out tokens`
          : undefined,
        error: errors.answer,
      },
    ];
  });

  readonly done = computed(() => this.answer() !== null);

  /** Message of the first step that failed, if any: the question has no answer. */
  readonly failure = computed(() => {
    const errors = this.errors();
    return ORDER.map((key) => errors[key]).find((error) => !!error) ?? null;
  });

  /** The step being run, for a progress line: "3/6 · Similarity with the chunks". */
  readonly progress = computed(() => {
    const key = this.running();
    if (key === null) return '';
    const step = this.steps().find((s) => s.key === key);
    return `${ORDER.indexOf(key) + 1}/${ORDER.length} · ${step?.title ?? key}`;
  });

  constructor(
    private readonly api: RagApi,
    readonly question: string,
    readonly documentIds: string[],
    reformulate = true,
  ) {
    this.searchText.set(question);
    // Skipped from the start; it can still be run from its step.
    this.reformulationSkipped.set(!reformulate);
  }

  canRun(key: QuestionStepKey): boolean {
    return this.running() === null && this.status(key) !== 'locked';
  }

  skipReformulation(): void {
    if (this.running() !== null) return;
    this.clearAfter('reformulate');
    this.reformulation.set(null);
    this.reformulationSkipped.set(true);
    this.errors.update((e) => ({ ...e, reformulate: undefined }));
    this.searchText.set(this.question);
  }

  /** The search text was edited: what was computed from it is stale. */
  setSearchText(text: string): void {
    this.searchText.set(text);
    this.clearAfter('reformulate');
  }

  setRankParameters(topK: number, minScore: number): void {
    this.topK.set(topK);
    this.minScore.set(minScore);
    this.clearAfter('similarity');
  }

  resetPrompt(): void {
    const prompt = this.prompt();
    if (!prompt) return;
    this.instructions.set(prompt.instructions);
    this.input.set(prompt.input);
  }

  async run(key: QuestionStepKey): Promise<boolean> {
    if (!this.canRun(key)) return false;

    this.running.set(key);
    this.errors.update((e) => ({ ...e, [key]: undefined }));
    try {
      await this.execute(key);
      return true;
    } catch (err) {
      this.errors.update((e) => ({ ...e, [key]: errorMessage(err) }));
      return false;
    } finally {
      this.running.set(null);
    }
  }

  /** Run every step that is not done yet, stopping at the first failure. */
  async runRemaining(): Promise<void> {
    for (const key of ORDER) {
      const status = this.status(key);
      if (status === 'done' || (key === 'reformulate' && this.reformulationSkipped())) continue;
      if (!(await this.run(key))) return;
    }
  }

  private async execute(key: QuestionStepKey): Promise<void> {
    switch (key) {
      case 'reformulate': {
        const result = await firstValueFrom(this.api.reformulate(this.question));
        this.clearAfter(key);
        this.reformulationSkipped.set(false);
        this.reformulation.set(result);
        this.searchText.set(result.reformulated);
        return;
      }
      case 'embed': {
        const result = await firstValueFrom(this.api.embedQuestion(this.searchText()));
        this.clearAfter(key);
        this.vector.set(result);
        return;
      }
      case 'similarity': {
        const result = await firstValueFrom(
          this.api.similarity(this.vector()!.values, this.documentIds, this.searchText()),
        );
        this.clearAfter(key);
        this.similarity.set(result);
        this.topK.set(result.top_k);
        this.minScore.set(result.min_score);
        return;
      }
      case 'rank': {
        const candidates = this.similarity()!.points.map((p) => ({
          chunk_id: p.chunk_id,
          score: p.score,
          vector_rank: p.vector_rank,
          keyword_score: p.keyword_score,
          keyword_rank: p.keyword_rank,
        }));
        const result = await firstValueFrom(
          this.api.rank(candidates, this.topK(), this.minScore()),
        );
        this.clearAfter(key);
        this.ranking.set(result);
        return;
      }
      case 'prompt': {
        const chunks = this.ranking()!
          .ranked.filter((r) => r.selected)
          .map((r) => ({ chunk_id: r.chunk_id, score: r.score }));
        // The answer is to the question as asked, not to the search query.
        const result = await firstValueFrom(this.api.buildPrompt(this.question, chunks));
        this.clearAfter(key);
        this.prompt.set(result);
        this.instructions.set(result.instructions);
        this.input.set(result.input);
        return;
      }
      case 'answer': {
        const result = await firstValueFrom(
          this.api.generateAnswer(this.instructions(), this.input()),
        );
        this.answer.set(result);
        return;
      }
    }
  }

  private status(key: QuestionStepKey): StepStatus {
    if (this.running() === key) return 'running';
    if (this.errors()[key]) return 'error';
    if (this.isDone(key)) return 'done';
    const index = ORDER.indexOf(key);
    if (index === 0) return 'ready';
    const previous = ORDER[index - 1];
    const previousDone =
      this.isDone(previous) || (previous === 'reformulate' && this.reformulationSkipped());
    return previousDone ? 'ready' : 'locked';
  }

  private isDone(key: QuestionStepKey): boolean {
    switch (key) {
      case 'reformulate':
        return this.reformulation() !== null;
      case 'embed':
        return this.vector() !== null;
      case 'similarity':
        return this.similarity() !== null;
      case 'rank':
        return this.ranking() !== null;
      case 'prompt':
        return this.prompt() !== null;
      case 'answer':
        return this.answer() !== null;
    }
  }

  private clearAfter(key: QuestionStepKey): void {
    const after = ORDER.slice(ORDER.indexOf(key) + 1);
    if (after.includes('embed')) this.vector.set(null);
    if (after.includes('similarity')) this.similarity.set(null);
    if (after.includes('rank')) this.ranking.set(null);
    if (after.includes('prompt')) this.prompt.set(null);
    if (after.includes('answer')) this.answer.set(null);
  }
}
