import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Optional layout helper for slides: a heading plus projected content.
 * Slides are free to skip it and use any markup they want.
 */
@Component({
  selector: 'pres-slide',
  template: `
    @if (heading()) {
      <h2 class="heading">{{ heading() }}</h2>
    }
    <div class="body"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 32px;
      font: var(--mat-sys-title-large);
    }

    .heading {
      margin: 0;
      font: var(--mat-sys-display-medium);
      color: var(--mat-sys-primary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Slide {
  readonly heading = input<string>();
}
