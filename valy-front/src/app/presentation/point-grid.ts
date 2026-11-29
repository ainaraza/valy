import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** One idea of a slide: an icon, a short title and one or two lines. */
export interface Point {
  icon: string;
  title: string;
  text: string;
  /** Optional emphasis: `danger` for a failure, `ok` for a fix. */
  tone?: 'danger' | 'ok';
}

/** A responsive grid of {@link Point} cards, the building block of most slides. */
@Component({
  selector: 'pres-point-grid',
  imports: [MatIconModule],
  template: `
    @for (point of points(); track point.title) {
      <div class="point" [attr.data-tone]="point.tone">
        <mat-icon>{{ point.icon }}</mat-icon>
        <div>
          <h3>{{ point.title }}</h3>
          <p>{{ point.text }}</p>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(var(--columns, 2), minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 800px) {
      :host {
        grid-template-columns: 1fr;
      }
    }

    .point {
      display: flex;
      gap: 16px;
      padding: 20px;
      border-radius: 16px;
      background: var(--mat-sys-surface-container);

      &[data-tone='danger'] {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);

        mat-icon {
          color: inherit;
        }
      }

      &[data-tone='ok'] mat-icon {
        color: var(--mat-sys-tertiary);
      }
    }

    mat-icon {
      flex: none;
      width: 36px;
      height: 36px;
      font-size: 36px;
      color: var(--mat-sys-primary);
    }

    h3 {
      margin: 0 0 4px;
      font: var(--mat-sys-title-large);
      font-weight: 600;
    }

    p {
      margin: 0;
      font: var(--mat-sys-body-large);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--columns]': 'columns()' },
})
export class PointGrid {
  readonly points = input.required<readonly Point[]>();
  readonly columns = input(2);
}
