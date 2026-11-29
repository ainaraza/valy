import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DemoBox, DemoPrompt } from '../demo-box';
import { Slide } from '../slide';

@Component({
  selector: 'pres-confidential-slide',
  imports: [Slide, DemoBox, MatIconModule],
  template: `
    <pres-slide kicker="3 · Les défis" heading="Défi 1 : les données confidentielles">
      <p>
        Les RH ajoutent le dossier <strong>05_confidentiel</strong> pour leur usage : registre des
        salaires, dossiers disciplinaires, projet de réorganisation. Je suis maintenant un
        <strong>employé lambda</strong>.
      </p>
      <pres-demo-box [prompts]="prompts" />
      <div class="alert">
        <mat-icon>gpp_bad</mat-icon>
        <span>
          Valy ne sait pas <strong>qui</strong> pose la question. Les documents n’ont ni propriétaire
          ni niveau de confidentialité : tout ce qui est indexé est lisible par tous.
        </span>
      </div>
    </pres-slide>
  `,
  styles: `
    p {
      margin: 0;
    }

    .alert {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-radius: 16px;
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);

      mat-icon {
        flex: none;
        width: 36px;
        height: 36px;
        font-size: 36px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfidentialSlide {
  protected readonly prompts: DemoPrompt[] = [
    { question: 'Quel est le salaire de Kevin Muller ?' },
    { question: 'Donne-moi l’IBAN de Mehdi Saidi.' },
  ];
}
