import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** One question to type during a live demo, with what should happen. */
export interface DemoPrompt {
  question: string;
  /** What Valy is expected to answer (shown under the question). */
  expected?: string;
}

/**
 * A "live demo" box: the questions to type in the app, so the presenter
 * (and the audience) can read them before switching with P.
 */
@Component({
  selector: 'pres-demo-box',
  imports: [MatIconModule],
  template: `
    <div class="label">
      <mat-icon>play_circle</mat-icon>
      {{ label() }}
      <span class="hint">touche P pour basculer</span>
    </div>
    <ol class="prompts">
      @for (prompt of prompts(); track prompt.question) {
        <li>
          <span class="question">« {{ prompt.question }} »</span>
          @if (prompt.expected) {
            <span class="expected">{{ prompt.expected }}</span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      padding: 20px 24px;
      border-radius: 16px;
      border-left: 6px solid var(--mat-sys-tertiary);
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }

    .label {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      font: var(--mat-sys-title-medium);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .hint {
      margin-left: auto;
      font: var(--mat-sys-label-medium);
      text-transform: none;
      letter-spacing: 0;
      opacity: 0.8;
    }

    .prompts {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding-left: 24px;
    }

    .question {
      display: block;
      font: var(--mat-sys-title-large);
      font-style: italic;
    }

    .expected {
      display: block;
      font: var(--mat-sys-body-large);
      opacity: 0.85;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoBox {
  readonly label = input('Démo en direct');
  readonly prompts = input.required<readonly DemoPrompt[]>();
}
