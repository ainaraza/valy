import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Point, PointGrid } from '../point-grid';
import { Slide } from '../slide';

@Component({
  selector: 'pres-personal-data-slide',
  imports: [Slide, PointGrid],
  template: `
    <pres-slide kicker="4 · Les solutions" heading="Protéger les données personnelles">
      <pres-point-grid [points]="points" [columns]="3" />
    </pres-slide>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonalDataSlide {
  protected readonly points: Point[] = [
    {
      icon: 'visibility_off',
      title: 'Masquer à l’indexation',
      text: 'Détecter IBAN, numéro de sécurité sociale, adresse personnelle et les remplacer avant de vectoriser.',
      tone: 'ok',
    },
    {
      icon: 'block',
      title: 'Ne pas tout indexer',
      text: 'Un registre de paie n’a rien à faire dans un assistant pour tous.',
      tone: 'ok',
    },
    {
      icon: 'history',
      title: 'Tracer',
      text: 'Un journal d’audit : qui a demandé quoi, et quelles sources ont été lues.',
      tone: 'ok',
    },
  ];
}
