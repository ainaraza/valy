import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Point, PointGrid } from '../point-grid';
import { Slide } from '../slide';

@Component({
  selector: 'pres-reliability-slide',
  imports: [Slide, PointGrid],
  template: `
    <pres-slide kicker="4 · Les solutions" heading="Fiabiliser les réponses">
      <pres-point-grid [points]="points" />
    </pres-slide>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReliabilitySlide {
  protected readonly points: Point[] = [
    {
      icon: 'difference',
      title: 'Versions',
      text: 'Stocker version, date d’effet et « remplacé par » ; retirer les versions abrogées de la recherche.',
      tone: 'ok',
    },
    {
      icon: 'event',
      title: 'Dates',
      text: 'Donner la date du jour au LLM et lui demander de tenir compte des dates d’effet.',
      tone: 'ok',
    },
    {
      icon: 'contact_support',
      title: 'Ambiguïté',
      text: 'Lui permettre de demander une précision : « Camille Durand ou Camille Noël ? »',
      tone: 'ok',
    },
    {
      icon: 'functions',
      title: 'Comptages, plusieurs étapes',
      text: 'Décomposer la question, ou interroger des données structurées (l’annuaire en table).',
      tone: 'ok',
    },
  ];
}
