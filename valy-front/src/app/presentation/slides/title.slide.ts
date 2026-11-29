import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'pres-title-slide',
  template: `
    <p class="eyebrow">Retrieval-Augmented Generation</p>
    <h1>Valy</h1>
    <p class="subtitle">Interroger les documents de l'entreprise… et ses limites</p>
  `,
  styles: `
    :host {
      display: block;
      text-align: center;
    }

    .eyebrow {
      margin: 0;
      font: var(--mat-sys-title-medium);
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);
    }

    h1 {
      margin: 16px 0;
      font: var(--mat-sys-display-large);
      font-size: clamp(4rem, 12vw, 9rem);
      line-height: 1;
      color: var(--mat-sys-primary);
    }

    .subtitle {
      margin: 0;
      font: var(--mat-sys-headline-small);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TitleSlide {}
