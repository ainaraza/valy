import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SlidePosition } from './slide.model';
import { SLIDES } from './slides.registry';

const STORAGE_KEY = 'valy.presentation.slide';

/**
 * Self-contained slide deck. It only knows about its own slides; the host
 * decides where it is displayed and tells it whether it is `active`
 * (keyboard navigation is only enabled while active).
 */
@Component({
  selector: 'pres-presentation',
  imports: [NgComponentOutlet, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule],
  templateUrl: './presentation.html',
  styleUrl: './presentation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class Presentation {
  /** Whether the deck is visible and should react to the keyboard. */
  readonly active = input(true);

  protected readonly slides = SLIDES;
  protected readonly index = signal(restoreIndex(SLIDES.length));
  protected readonly direction = signal<'forward' | 'backward'>('forward');

  /** Wrapped in an array so `@for` re-creates the slide (and animates) on change. */
  protected readonly current = computed(() => [this.slides[this.index()]]);
  protected readonly isFirst = computed(() => this.index() === 0);
  protected readonly isLast = computed(() => this.index() === this.slides.length - 1);
  protected readonly progress = computed(() => ((this.index() + 1) / this.slides.length) * 100);

  readonly position = computed<SlidePosition>(() => ({
    index: this.index(),
    total: this.slides.length,
    title: this.slides[this.index()].title,
  }));

  constructor() {
    effect(() => saveIndex(this.index()));
  }

  next(): void {
    this.goTo(this.index() + 1);
  }

  previous(): void {
    this.goTo(this.index() - 1);
  }

  goTo(target: number): void {
    const clamped = Math.max(0, Math.min(target, this.slides.length - 1));
    if (clamped === this.index()) return;
    this.direction.set(clamped > this.index() ? 'forward' : 'backward');
    this.index.set(clamped);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.active() || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (isEditable(event.target)) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown': // presentation clickers send PageUp/PageDown
        this.next();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        this.previous();
        break;
      case 'Home':
        this.goTo(0);
        break;
      case 'End':
        this.goTo(this.slides.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  );
}

function restoreIndex(total: number): number {
  try {
    const stored = Number(sessionStorage.getItem(STORAGE_KEY));
    return Number.isInteger(stored) && stored >= 0 && stored < total ? stored : 0;
  } catch {
    return 0;
  }
}

function saveIndex(index: number): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, String(index));
  } catch {
    // Storage unavailable (private mode, etc.): the deck simply restarts at slide 1.
  }
}
