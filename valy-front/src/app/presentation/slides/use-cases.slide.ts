import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Point, PointGrid } from '../point-grid';
import { Slide } from '../slide';

@Component({
  selector: 'pres-use-cases-slide',
  imports: [Slide, PointGrid],
  template: `
    <pres-slide kicker="Pour conclure" heading="Où utilise-t-on le RAG ?">
      <pres-point-grid [points]="points" [columns]="3" />
    </pres-slide>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UseCasesSlide {
  protected readonly points: Point[] = [
    {
      icon: 'support_agent',
      title: 'Support client',
      text: 'Chatbots qui répondent à partir des FAQ, manuels et tickets passés.',
    },
    {
      icon: 'badge',
      title: 'RH et intranet',
      text: 'Assistant pour les salariés : congés, télétravail, notes de frais, onboarding.',
    },
    {
      icon: 'gavel',
      title: 'Juridique et conformité',
      text: 'Recherche dans les contrats, la réglementation et la jurisprudence.',
    },
    {
      icon: 'medical_services',
      title: 'Santé',
      text: 'Aide à la décision à partir des protocoles et de la littérature médicale.',
    },
    {
      icon: 'code',
      title: 'Développement logiciel',
      text: 'Questions sur la documentation technique et le code d’un projet.',
    },
    {
      icon: 'account_balance',
      title: 'Finance et banque',
      text: 'Analyse de rapports, de procédures internes et de données de marché.',
    },
  ];
}
