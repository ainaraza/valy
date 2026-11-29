import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DemoBox, DemoPrompt } from '../demo-box';
import { Slide } from '../slide';

@Component({
  selector: 'pres-demo-empty-slide',
  imports: [Slide, DemoBox],
  template: `
    <pres-slide kicker="2 · La démo" heading="Démo 1 : Valy sans documents">
      <p>La base est vide. Posons une question simple d’employé.</p>
      <pres-demo-box [prompts]="prompts" />
      <p class="takeaway">Il ne sait pas… et il le dit, au lieu d’inventer.</p>
    </pres-slide>
  `,
  styles: `
    p {
      margin: 0;
    }

    .takeaway {
      font: var(--mat-sys-headline-small);
      color: var(--mat-sys-primary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoEmptySlide {
  protected readonly prompts: DemoPrompt[] = [
    {
      question: 'Combien de jours de télétravail par semaine puis-je faire ?',
      expected: 'Attendu : « je n’ai pas trouvé l’information dans les documents ».',
    },
  ];
}
