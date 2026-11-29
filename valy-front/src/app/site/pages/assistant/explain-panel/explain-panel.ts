import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AssistantStore } from '../data/assistant.store';
import { QuestionSteps } from '../pipeline/question-steps';

/** Side panel explaining how the answer to one question was built. */
@Component({
  selector: 'site-explain-panel',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    QuestionSteps,
  ],
  template: `
    @if (store.explained(); as exchange) {
      <header class="panel-header">
        <h2 id="explain-title">How this answer was built</h2>
        <button
          mat-icon-button
          type="button"
          (click)="store.closeExplain()"
          matTooltip="Close (Esc)"
          aria-label="Close the explanation"
        >
          <mat-icon>close</mat-icon>
        </button>
      </header>

      <p class="question">{{ exchange.question }}</p>

      @if (exchange.pipeline.running() !== null) {
        <p class="running">
          <mat-spinner diameter="16" />
          Running {{ exchange.pipeline.progress() }}…
        </p>
      }

      <div class="body">
        <!-- Re-created for each question, so no step stays open from the previous one. -->
        @for (item of [exchange]; track item.id) {
          <site-question-steps [pipeline]="item.pipeline" />
        }
      </div>
    }
  `,
  styleUrl: './explain-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'complementary',
    'aria-labelledby': 'explain-title',
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class ExplainPanel {
  protected readonly store = inject(AssistantStore);

  protected onEscape(event: Event): void {
    // Escape is also used by the presentation drawer and by open menus.
    if (event.defaultPrevented) return;
    this.store.closeExplain();
  }
}
