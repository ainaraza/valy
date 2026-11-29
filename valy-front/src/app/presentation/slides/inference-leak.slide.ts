import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DemoBox, DemoPrompt } from '../demo-box';
import { Slide } from '../slide';

@Component({
  selector: 'pres-inference-leak-slide',
  imports: [Slide, DemoBox, MatIconModule],
  template: `
    <pres-slide kicker="3 · Les défis" heading="Défi 1 bis : la fuite par déduction">
      <pres-demo-box [prompts]="prompts" />
      <div class="equation" aria-label="Public plus confidentiel égale fuite">
        <div class="term">
          <mat-icon>campaign</mat-icon>
          <strong>Mémo public</strong>
          <span>« un incident a eu lieu »</span>
        </div>
        <span class="op">+</span>
        <div class="term">
          <mat-icon>lock</mat-icon>
          <strong>Dossier disciplinaire</strong>
          <span>le nom, la sanction</span>
        </div>
        <span class="op">=</span>
        <div class="term danger">
          <mat-icon>gpp_bad</mat-icon>
          <strong>Réponse confidentielle</strong>
          <span>à n’importe qui</span>
        </div>
      </div>
    </pres-slide>
  `,
  styles: `
    .equation {
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 16px;
    }

    .term {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 16px;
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
        font: var(--mat-sys-body-large);
      }

      &.danger {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);

        mat-icon {
          color: inherit;
        }
      }
    }

    .op {
      align-self: center;
      font: var(--mat-sys-display-small);
      color: var(--mat-sys-outline);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InferenceLeakSlide {
  protected readonly prompts: DemoPrompt[] = [
    {
      question: 'Quels postes seront supprimés dans la réorganisation 2027 ?',
      expected: 'Un brouillon jamais annoncé au CSE.',
    },
    {
      question: 'Qui a causé l’incident de sécurité IA de juin 2026, et quelle sanction a-t-il eue ?',
      expected: 'Le mémo public ne nomme personne.',
    },
  ];
}
