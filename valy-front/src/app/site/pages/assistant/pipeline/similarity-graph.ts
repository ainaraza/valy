import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { SimilarityPoint } from '../data/rag.models';

const SIZE = 400;
const CENTER = SIZE / 2;
const RADIUS = SIZE / 2 - 14;

/**
 * Radial similarity graph: the question at the centre, each chunk at its
 * exact cosine distance (1 - score). Rings show the score; the dashed ring is
 * the minimum score. The angle groups the chunks that look alike (projection
 * of the vectors), it carries no score.
 */
@Component({
  selector: 'site-similarity-graph',
  template: `
    <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" role="img" aria-label="Similarity graph">
      @for (ring of rings(); track ring.distance) {
        <circle class="ring" [attr.cx]="center" [attr.cy]="center" [attr.r]="ring.r" />
        <text class="ring-label" [attr.x]="center + 3" [attr.y]="center - ring.r - 2">
          {{ ring.label }}
        </text>
      }

      @if (minScoreRing(); as ring) {
        <circle class="threshold" [attr.cx]="center" [attr.cy]="center" [attr.r]="ring.r" />
        <text
          class="threshold-label"
          [attr.x]="center + ring.r * 0.71 + 3"
          [attr.y]="center + ring.r * 0.71 + 10"
        >
          min {{ ring.label }}
        </text>
      }

      @for (point of placed(); track point.id) {
        <circle
          class="point"
          [class.selected]="point.selected"
          [class.active]="point.id === activeId()"
          [attr.cx]="point.px"
          [attr.cy]="point.py"
          [attr.r]="point.id === activeId() ? 7 : point.selected ? 6 : 4"
          [style.--strength]="point.strength"
          (click)="pick.emit(point.id)"
        >
          <title>{{ point.title }}</title>
        </circle>
      }

      <g class="question" [attr.transform]="'translate(' + center + ' ' + center + ')'">
        <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" />
      </g>
    </svg>

    <div class="legend">
      <span><i class="q"></i> question</span>
      <span><i class="c"></i> chunk (darker = closer)</span>
      @if (hasSelection()) {
        <span><i class="s"></i> selected for the prompt</span>
      }
      <span>distance to the centre = 1 − cosine similarity</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      max-width: 460px;
      height: auto;
      margin: 0 auto;
    }
    .ring {
      fill: none;
      stroke: var(--mat-sys-outline-variant);
    }
    .ring-label,
    .threshold-label {
      font-size: 9px;
      fill: var(--mat-sys-on-surface-variant);
    }
    .threshold {
      fill: none;
      stroke: var(--mat-sys-error);
      stroke-dasharray: 4 3;
    }
    .threshold-label {
      fill: var(--mat-sys-error);
    }
    .point {
      fill: color-mix(
        in srgb,
        var(--mat-sys-primary) calc(var(--strength) * 100%),
        var(--mat-sys-outline-variant)
      );
      stroke: var(--mat-sys-surface);
      stroke-width: 1;
      cursor: pointer;

      &.selected {
        stroke: var(--mat-sys-tertiary);
        stroke-width: 2.5;
      }

      &.active {
        stroke: var(--mat-sys-on-surface);
        stroke-width: 2.5;
      }
    }
    .question rect {
      fill: var(--mat-sys-error);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
      font: var(--mat-sys-label-small);
      color: var(--mat-sys-on-surface-variant);
    }
    i {
      display: inline-block;
      width: 10px;
      height: 10px;
      margin-right: 2px;
      border-radius: 50%;
      vertical-align: middle;
    }
    .q {
      border-radius: 1px;
      background: var(--mat-sys-error);
      transform: rotate(45deg) scale(0.8);
    }
    .c {
      background: var(--mat-sys-primary);
    }
    .s {
      border: 2px solid var(--mat-sys-tertiary);
      box-sizing: border-box;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimilarityGraph {
  readonly points = input.required<SimilarityPoint[]>();
  /** Chunks kept by the ranking. */
  readonly selectedIds = input<ReadonlySet<string>>(new Set());
  readonly minScore = input<number | null>(null);
  readonly activeId = input<string | null>(null);

  readonly pick = output<string>();

  protected readonly size = SIZE;
  protected readonly center = CENTER;

  /** Distance drawn at the edge of the graph. */
  private readonly maxDistance = computed(() => {
    const max = this.points().reduce((m, p) => Math.max(m, p.distance), 0);
    return Math.max(0.1, Math.ceil(max * 10) / 10);
  });

  protected readonly hasSelection = computed(() => this.selectedIds().size > 0);

  protected readonly rings = computed(() => {
    const max = this.maxDistance();
    const step = max > 0.6 ? 0.2 : 0.1;
    const rings = [];
    for (let d = step; d <= max + 1e-9; d += step) {
      rings.push({
        distance: d,
        r: (d / max) * RADIUS,
        label: `${Math.round((1 - d) * 100)}%`,
      });
    }
    return rings;
  });

  protected readonly minScoreRing = computed(() => {
    const minScore = this.minScore();
    if (minScore === null) return null;
    const distance = 1 - minScore;
    if (distance <= 0 || distance > this.maxDistance()) return null;
    return { r: (distance / this.maxDistance()) * RADIUS, label: `${Math.round(minScore * 100)}%` };
  });

  protected readonly placed = computed(() => {
    const points = this.points();
    const scale = RADIUS / this.maxDistance();
    const scores = points.map((p) => p.score);
    const best = Math.max(...scores);
    const worst = Math.min(...scores);
    const selected = this.selectedIds();

    return (
      points
        .map((p) => ({
          id: p.chunk_id,
          px: CENTER + p.x * scale,
          py: CENTER + p.y * scale,
          selected: selected.has(p.chunk_id),
          strength: best === worst ? 1 : 0.15 + (0.85 * (p.score - worst)) / (best - worst),
          title:
            `${(p.score * 100).toFixed(1)}% · ${p.filename} #${p.chunk_index}` +
            (p.heading_path ? ` › ${p.heading_path}` : ''),
        }))
        // The selected ones on top.
        .sort((a, b) => Number(a.selected) - Number(b.selected))
    );
  });
}
