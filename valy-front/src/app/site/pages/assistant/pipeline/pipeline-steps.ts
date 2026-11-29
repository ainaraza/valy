import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  input,
  model,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import { PipelineStepView, StepStatus } from '../data/rag.models';

const STATUS_ICONS: Record<StepStatus, string> = {
  locked: 'lock',
  ready: 'play_arrow',
  running: '',
  done: 'check',
  skipped: 'redo',
  error: 'priority_high',
};

/**
 * Vertical list of the steps of a pipeline. Each step is run with its own
 * button, once the previous one is done; selecting a step opens its result
 * right under it, rendered by the `viewer` template (context: the step key).
 * In `readonly` mode the steps are only shown, as they ran: no run, skip or
 * "run remaining" button.
 */
@Component({
  selector: 'site-pipeline-steps',
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  template: `
    @if (!readonly()) {
      <div class="toolbar">
        <span class="progress">{{ doneCount() }} / {{ actionable() }} steps done</span>
        <button
          mat-stroked-button
          type="button"
          [disabled]="busy() || doneCount() === actionable()"
          (click)="runRemaining.emit()"
        >
          <mat-icon>fast_forward</mat-icon>
          Run the remaining steps
        </button>
      </div>
    }

    <ol class="steps">
      @for (step of steps(); track step.key; let i = $index) {
        <li
          class="step"
          [attr.data-status]="step.status"
          [class.selected]="selected() === step.key"
          [class.openable]="isOpenable(step)"
        >
          <div class="step-row">
            <span class="badge" [attr.aria-label]="step.status">
              @if (step.status === 'running') {
                <mat-spinner diameter="18" />
              } @else if (step.status === 'ready' || step.status === 'locked') {
                {{ i + 1 }}
              } @else {
                <mat-icon>{{ icons[step.status] }}</mat-icon>
              }
            </span>

            <button
              type="button"
              class="step-body"
              [disabled]="!isOpenable(step)"
              [attr.aria-expanded]="selected() === step.key"
              (click)="toggle(step)"
            >
              <span class="title">
                {{ step.title }}
                @if (step.durationMs !== null && step.durationMs !== undefined) {
                  <span class="duration">{{ formatDuration(step.durationMs) }}</span>
                }
              </span>
              <span class="description">{{ step.description }}</span>
              @if (step.summary) {
                <span class="summary">{{ step.summary }}</span>
              }
              @if (step.error) {
                <span class="error">{{ step.error }}</span>
              }
            </button>

            <div class="actions">
              @if (!step.static && !readonly()) {
                @if (step.skippable && step.status !== 'skipped' && step.status !== 'running') {
                  <button
                    mat-button
                    type="button"
                    [disabled]="busy()"
                    (click)="skip.emit(step.key)"
                    matTooltip="Go on without this step"
                  >
                    Skip
                  </button>
                }
                <button
                  mat-button
                  [class.primary]="step.status === 'ready' || step.status === 'error'"
                  type="button"
                  [disabled]="busy() || step.status === 'locked'"
                  (click)="onRun(step)"
                >
                  @if (runIcon(step); as icon) {
                    <mat-icon>{{ icon }}</mat-icon>
                  }
                  {{ runLabel(step) }}
                </button>
              }
            </div>
          </div>

          @if (selected() === step.key && isOpenable(step) && viewer()) {
            <div class="viewer">
              <ng-container *ngTemplateOutlet="viewer()!; context: { $implicit: step.key }" />
            </div>
          }
        </li>
      }
    </ol>
  `,
  styleUrl: './pipeline-steps.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PipelineSteps {
  readonly steps = input.required<PipelineStepView[]>();
  readonly busy = input(false);
  readonly readonly = input(false);
  readonly viewer = input<TemplateRef<{ $implicit: string }>>();
  /** Key of the step whose result is open. */
  readonly selected = model<string | null>(null);

  readonly run = output<string>();
  readonly skip = output<string>();
  readonly runRemaining = output<void>();

  protected readonly icons = STATUS_ICONS;
  protected readonly actionable = computed(() => this.steps().filter((s) => !s.static).length);
  protected readonly doneCount = computed(
    () =>
      this.steps().filter((s) => !s.static && (s.status === 'done' || s.status === 'skipped'))
        .length,
  );

  protected isOpenable(step: PipelineStepView): boolean {
    return step.status === 'done' || (step.static ?? false);
  }

  protected toggle(step: PipelineStepView): void {
    this.selected.set(this.selected() === step.key ? null : step.key);
  }

  protected onRun(step: PipelineStepView): void {
    // Show the result of the step as soon as it is there.
    this.selected.set(step.key);
    this.run.emit(step.key);
  }

  protected runIcon(step: PipelineStepView): string {
    if (step.status === 'running') return '';
    return step.status === 'done' || step.status === 'error' ? 'replay' : 'play_arrow';
  }

  protected runLabel(step: PipelineStepView): string {
    switch (step.status) {
      case 'done':
        return 'Run again';
      case 'error':
        return 'Retry';
      case 'running':
        return 'Running…';
      default:
        return 'Run';
    }
  }

  protected formatDuration(ms: number): string {
    return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
  }
}
