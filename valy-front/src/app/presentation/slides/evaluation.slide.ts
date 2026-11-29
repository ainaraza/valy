import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

@Component({
  selector: 'pres-evaluation-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide kicker="4 · Les solutions" heading="Mesurer, à chaque changement">
      <p>
        Un jeu d’environ <strong>60 questions</strong> avec leurs réponses attendues, rangées par type :
      </p>
      <ul class="types">
        @for (type of types; track type) {
          <li>{{ type }}</li>
        }
      </ul>
      <div class="loop">
        @for (step of loop; track step; let last = $last) {
          <span class="step">{{ step }}</span>
          <mat-icon>{{ last ? 'replay' : 'arrow_forward' }}</mat-icon>
        }
      </div>
      <p class="takeaway">Sans mesure, on ne sait pas si une amélioration en casse une autre.</p>
    </pres-slide>
  `,
  styles: `
    p {
      margin: 0;
    }

    .types {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        padding: 6px 16px;
        border-radius: 999px;
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
        font: var(--mat-sys-label-large);
      }
    }

    .loop {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;

      mat-icon {
        color: var(--mat-sys-outline);
      }
    }

    .step {
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
      font: var(--mat-sys-body-large);
    }

    .takeaway {
      font: var(--mat-sys-headline-small);
      color: var(--mat-sys-primary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaluationSlide {
  protected readonly types = [
    'factuel',
    'plusieurs étapes',
    'agrégation',
    'ambiguïté',
    'conflit de versions',
    'accès restreint',
  ];

  protected readonly loop = [
    'Changer un réglage (découpage, recherche, prompt)',
    'Relancer les 60 questions',
    'Comparer les scores',
  ];
}
