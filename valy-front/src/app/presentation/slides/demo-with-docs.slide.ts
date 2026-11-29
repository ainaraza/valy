import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DemoBox, DemoPrompt } from '../demo-box';
import { Slide } from '../slide';

@Component({
  selector: 'pres-demo-with-docs-slide',
  imports: [Slide, DemoBox],
  template: `
    <pres-slide kicker="2 · La démo" heading="Démo 2 : la même question, avec les documents">
      <pres-demo-box [prompts]="prompts" />
      <p>Ouvrir <strong>Sources</strong> et <strong>Explain</strong> : c’est le schéma du RAG, en vrai.</p>
    </pres-slide>
  `,
  styles: `
    p {
      margin: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoWithDocsSlide {
  protected readonly prompts: DemoPrompt[] = [
    {
      question: 'Combien de jours de télétravail par semaine puis-je faire ?',
      expected: 'Jusqu’à 3 jours, présence obligatoire le mardi, avec les sources citées.',
    },
    {
      question: 'Que signifie TEBA ?',
      expected: 'Transparence, Exigence, Bienveillance, Audace.',
    },
    {
      question: 'Combien coûte le contrat avec l’hébergeur cloud de ValyFlow ?',
      expected: 'NuageFrance Hébergement Fictif, 312 000 € HT par an.',
    },
  ];
}
