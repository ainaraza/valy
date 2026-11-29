import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Point, PointGrid } from '../point-grid';
import { Slide } from '../slide';

@Component({
  selector: 'pres-valy-internals-slide',
  imports: [Slide, PointGrid],
  template: `
    <pres-slide kicker="1 · Le RAG" heading="Valy sous le capot">
      <pres-point-grid [points]="points" />
    </pres-slide>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ValyInternalsSlide {
  protected readonly points: Point[] = [
    {
      icon: 'content_cut',
      title: 'Découpage',
      text: 'Morceaux d’environ 800 tokens, avec 100 tokens de recouvrement pour ne pas couper une idée en deux.',
    },
    {
      icon: 'join_inner',
      title: 'Recherche hybride',
      text: 'Par le sens (vecteurs) et par les mots-clés, fusionnés (RRF). Les mots-clés rattrapent les noms et les codes comme « VF-018 ».',
    },
    {
      icon: 'rule',
      title: 'Un prompt strict',
      text: 'Les 20 meilleurs extraits, la consigne de n’utiliser qu’eux, de les citer [n], et de dire « je n’ai pas trouvé » sinon.',
    },
    {
      icon: 'insights',
      title: 'Explain',
      text: 'Chaque réponse montre ses étapes : vecteur de la question, morceaux retenus avec leur score, prompt envoyé.',
    },
  ];
}
