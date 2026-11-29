import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Point, PointGrid } from '../point-grid';
import { Slide } from '../slide';

@Component({
  selector: 'pres-problem-slide',
  imports: [Slide, PointGrid],
  template: `
    <pres-slide kicker="1 · Le RAG" heading="Un LLM ne connaît pas votre entreprise">
      <pres-point-grid [points]="points" />
      <p class="question">« Combien de jours de télétravail ai-je droit ? »</p>
    </pres-slide>
  `,
  styles: `
    .question {
      margin: 8px 0 0;
      text-align: center;
      font: var(--mat-sys-headline-medium);
      font-style: italic;
      color: var(--mat-sys-tertiary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProblemSlide {
  protected readonly points: Point[] = [
    {
      icon: 'public',
      title: 'Il a appris sur Internet',
      text: 'Jusqu’à une certaine date. Rien sur nos politiques, nos clients, nos collègues.',
    },
    {
      icon: 'psychology_alt',
      title: 'Il peut inventer',
      text: 'Quand il ne sait pas, il produit une réponse plausible : l’hallucination.',
    },
    {
      icon: 'payments',
      title: 'Le réentraîner coûte cher',
      text: 'Et ce serait périmé à la prochaine mise à jour d’un document.',
    },
    {
      icon: 'lightbulb',
      title: 'L’idée du RAG',
      text: 'Ne pas lui apprendre nos documents : les lui donner à lire au moment de la question.',
      tone: 'ok',
    },
  ];
}
