import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

interface Step {
  icon: string;
  title: string;
  detail: string;
  /** Highlighted: the step where the two flows meet. */
  key?: boolean;
}

/**
 * RAG in one picture. Indexing (top, once per document) feeds the vector
 * database, which the question flow (bottom) searches. The search sits
 * under the database so the link between the two reads as one arrow.
 */
@Component({
  selector: 'pres-rag-diagram-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide kicker="1 · Le RAG" heading="Le RAG en une image">
      <div class="diagram">
        <p class="lane-label top">Indexation · une fois par document</p>
        @for (step of indexing; track step.title; let i = $index; let last = $last) {
          <div class="step" [class.key]="step.key" [class.arrow]="!last" [style.--i]="i" [style.grid-row]="2">
            <mat-icon>{{ step.icon }}</mat-icon>
            <strong>{{ step.title }}</strong>
            <span>{{ step.detail }}</span>
          </div>
        }

        <div class="link" aria-hidden="true">
          <mat-icon>south</mat-icon>
        </div>

        @for (step of answering; track step.title; let i = $index; let last = $last) {
          <div class="step" [class.key]="step.key" [class.arrow]="!last" [style.--i]="i + 4" [style.grid-row]="4">
            <mat-icon>{{ step.icon }}</mat-icon>
            <strong>{{ step.title }}</strong>
            <span>{{ step.detail }}</span>
          </div>
        }
        <p class="lane-label bottom">Réponse · à chaque question</p>
      </div>
      <p class="caption">Un examen à livre ouvert : le LLM ne récite pas, il lit les pages qu’on lui tend.</p>
    </pres-slide>
  `,
  styles: `
    .diagram {
      --gap: 28px;
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      column-gap: var(--gap);
      row-gap: 8px;
    }

    .lane-label {
      grid-column: 1 / -1;
      margin: 0;
      font: var(--mat-sys-label-large);
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);

      &.top {
        grid-row: 1;
      }

      &.bottom {
        grid-row: 5;
      }
    }

    .step {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 16px 8px;
      border-radius: 16px;
      background: var(--mat-sys-surface-container);
      text-align: center;

      mat-icon {
        width: 36px;
        height: 36px;
        font-size: 36px;
        color: var(--mat-sys-primary);
      }

      strong {
        font: var(--mat-sys-title-medium);
        font-weight: 600;
      }

      span {
        font: var(--mat-sys-body-medium);
        color: var(--mat-sys-on-surface-variant);
      }

      &.key {
        outline: 2px solid var(--mat-sys-primary);
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }

      // The arrow to the next step, drawn in the column gap.
      &.arrow::after {
        content: '→';
        position: absolute;
        top: 50%;
        right: calc(var(--gap) * -1);
        width: var(--gap);
        transform: translateY(-50%);
        text-align: center;
        font: var(--mat-sys-headline-small);
        color: var(--mat-sys-outline);
      }
    }

    .link {
      grid-row: 3;
      grid-column: 3;
      display: flex;
      justify-content: center;
      color: var(--mat-sys-primary);
    }

    .caption {
      margin: 0;
      text-align: center;
      font: var(--mat-sys-title-large);
      font-style: italic;
      color: var(--mat-sys-tertiary);
    }

    @media (prefers-reduced-motion: no-preference) {
      .step,
      .link {
        animation: appear 400ms both;
        animation-delay: calc(var(--i, 3.5) * 180ms);
      }
    }

    @keyframes appear {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RagDiagramSlide {
  protected readonly indexing: Step[] = [
    { icon: 'description', title: 'Document', detail: 'PDF, Word, texte…' },
    { icon: 'content_cut', title: 'Morceaux', detail: 'découpés puis vectorisés' },
    { icon: 'database', title: 'Base vectorielle', detail: 'un vecteur par morceau', key: true },
  ];

  protected readonly answering: Step[] = [
    { icon: 'help', title: 'Question', detail: 'de l’utilisateur' },
    { icon: 'scatter_plot', title: 'Vecteur', detail: 'de la question' },
    { icon: 'search', title: 'Recherche', detail: 'morceaux les plus proches', key: true },
    { icon: 'article', title: 'Prompt', detail: 'extraits + question' },
    { icon: 'smart_toy', title: 'LLM', detail: 'rédige la réponse' },
    { icon: 'task_alt', title: 'Réponse', detail: 'avec citations [1] [2]' },
  ];
}
