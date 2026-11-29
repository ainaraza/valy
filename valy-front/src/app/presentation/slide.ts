import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Optional layout helper for slides: a kicker (the part of the talk), a
 * heading, then projected content. Slides are free to skip it.
 */
@Component({
  selector: 'pres-slide',
  template: `
    @if (kicker()) {
      <p class="kicker">{{ kicker() }}</p>
    }
    @if (heading()) {
      <h2 class="heading">{{ heading() }}</h2>
    }
    <div class="body"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      font: var(--mat-sys-title-large);
    }

    .kicker {
      margin: 0 0 8px;
      font: var(--mat-sys-label-large);
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);
    }

    .heading {
      margin: 0 0 32px;
      font: var(--mat-sys-display-small);
      color: var(--mat-sys-primary);
    }

    .body {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Slide {
  readonly heading = input<string>();
  readonly kicker = input<string>();
}
