import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'pres-thanks-slide',
  imports: [MatIconModule],
  template: `
    <p class="summary">
      Le RAG rend un LLM utile sur nos documents.<br />
      Le vrai travail : décider ce qu’il a le droit de lire.
    </p>
    <mat-icon class="icon">forum</mat-icon>
    <h1>Merci</h1>
    <p class="questions">Des questions ?</p>
  `,
  styles: `
    :host {
      display: block;
      text-align: center;
    }

    .summary {
      margin: 0 0 40px;
      font: var(--mat-sys-headline-small);
      color: var(--mat-sys-on-surface-variant);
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

    .questions {
      margin: 0;
      font: var(--mat-sys-headline-medium);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThanksSlide {}
