import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

interface Flow {
  label: string;
  steps: { text: string; tone?: 'danger' | 'ok' }[];
}

/** Today's flow against the filtered one: the rights apply in the search. */
@Component({
  selector: 'pres-access-control-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide kicker="4 · Les solutions" heading="Filtrer avant le LLM, pas dans le prompt">
      <div class="levels">
        <span>Chaque document reçoit un niveau à l’import :</span>
        @for (level of levels; track level) {
          <span class="level">{{ level }}</span>
        }
      </div>

      @for (flow of flows; track flow.label) {
        <div class="flow">
          <span class="flow-label">{{ flow.label }}</span>
          @for (step of flow.steps; track step.text; let last = $last) {
            <span class="step" [attr.data-tone]="step.tone">{{ step.text }}</span>
            @if (!last) {
              <mat-icon class="arrow">arrow_forward</mat-icon>
            }
          }
        </div>
      }

      <blockquote>Le prompt n’est pas une barrière de sécurité : il se contourne en reformulant.</blockquote>
    </pres-slide>
  `,
  styles: `
    .levels {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .level {
      padding: 4px 14px;
      border-radius: 999px;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
      font: var(--mat-sys-label-large);
    }

    .flow {
      display: grid;
      grid-template-columns: 150px repeat(3, minmax(0, 1fr) 32px) minmax(0, 1fr);
      align-items: center;
      gap: 8px;
    }

    .flow-label {
      font: var(--mat-sys-title-medium);
      font-weight: 600;
    }

    .step {
      padding: 12px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
      text-align: center;
      font: var(--mat-sys-body-large);

      &[data-tone='danger'] {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      &[data-tone='ok'] {
        outline: 2px solid var(--mat-sys-tertiary);
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }
    }

    .arrow {
      justify-self: center;
      color: var(--mat-sys-outline);
    }

    blockquote {
      margin: 8px 0 0;
      padding-left: 16px;
      border-left: 4px solid var(--mat-sys-primary);
      font: var(--mat-sys-headline-small);
      font-style: italic;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessControlSlide {
  protected readonly levels = ['Public', 'Interne', 'Confidentiel', 'Restreint'];

  protected readonly flows: Flow[] = [
    {
      label: 'Aujourd’hui',
      steps: [
        { text: 'Question' },
        { text: 'Recherche dans tous les morceaux', tone: 'danger' },
        { text: 'LLM : « ne révèle pas les salaires »' },
        { text: '42 000 € brut…', tone: 'danger' },
      ],
    },
    {
      label: 'Avec filtre',
      steps: [
        { text: 'Question + droits de l’utilisateur' },
        { text: 'Recherche dans les morceaux autorisés', tone: 'ok' },
        { text: 'LLM' },
        { text: '« Je n’ai pas trouvé »', tone: 'ok' },
      ],
    },
  ];
}
