import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const COLUMNS = 64;
const CELL = 8;

/**
 * A vector drawn as a grid of cells, one per dimension: blue for positive
 * values, orange for negative ones, the stronger the larger the value.
 */
@Component({
  selector: 'site-vector-heatmap',
  template: `
    <svg
      [attr.viewBox]="'0 0 ' + width + ' ' + height()"
      role="img"
      [attr.aria-label]="'Heatmap of a vector of ' + values().length + ' dimensions'"
    >
      @for (cell of cells(); track cell.i) {
        <rect
          [attr.x]="cell.x"
          [attr.y]="cell.y"
          [attr.width]="size - 1"
          [attr.height]="size - 1"
          [attr.fill]="cell.fill"
        >
          <title>[{{ cell.i }}] {{ cell.value }}</title>
        </rect>
      }
    </svg>
    <div class="legend">
      <span><i class="neg"></i> negative</span>
      <span><i class="pos"></i> positive</span>
      <span>max |value| {{ maxAbs().toFixed(4) }} · hover a cell for its value</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      max-width: 640px;
      height: auto;
      border-radius: 4px;
      background: var(--mat-sys-surface-container);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 4px;
      font: var(--mat-sys-label-small);
      color: var(--mat-sys-on-surface-variant);
    }
    i {
      display: inline-block;
      width: 10px;
      height: 10px;
      margin-right: 2px;
      vertical-align: middle;
    }
    .pos {
      background: rgb(25 103 210);
    }
    .neg {
      background: rgb(230 100 30);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VectorHeatmap {
  readonly values = input.required<number[]>();

  protected readonly size = CELL;
  protected readonly width = COLUMNS * CELL;
  protected readonly height = computed(() => Math.ceil(this.values().length / COLUMNS) * CELL);
  protected readonly maxAbs = computed(() =>
    this.values().reduce((max, v) => Math.max(max, Math.abs(v)), 0),
  );

  protected readonly cells = computed(() => {
    const max = this.maxAbs() || 1;
    return this.values().map((value, i) => {
      // Square root: small values stay visible next to the few large ones.
      const strength = Math.sqrt(Math.abs(value) / max).toFixed(3);
      return {
        i,
        value: value.toFixed(6),
        x: (i % COLUMNS) * CELL,
        y: Math.floor(i / COLUMNS) * CELL,
        fill: value >= 0 ? `rgb(25 103 210 / ${strength})` : `rgb(230 100 30 / ${strength})`,
      };
    });
  });
}
