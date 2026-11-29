import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'pres-thanks-slide',
  imports: [MatIconModule],
  template: `
    <mat-icon class="icon">forum</mat-icon>
    <h1>Thank you</h1>
    <p>Questions?</p>
  `,
  styles: `
    :host {
      display: block;
      text-align: center;
    }

    .icon {
      width: 96px;
      height: 96px;
      font-size: 96px;
      color: var(--mat-sys-primary);
    }

    h1 {
      margin: 16px 0 8px;
      font: var(--mat-sys-display-large);
    }

    p {
      margin: 0;
      font: var(--mat-sys-headline-medium);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThanksSlide {}
