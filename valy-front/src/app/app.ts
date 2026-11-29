import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Presentation } from '@presentation';
import { PresentationDrawer } from './shell/presentation-drawer/presentation-drawer';

/**
 * Shell: only wires the two independent parts together.
 * - the presentation, inside the slide-down drawer;
 * - the website, rendered by the router below the top bar.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, PresentationDrawer, Presentation],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class App {
  protected readonly presentationOpen = signal(false);

  protected onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (isEditable(event.target)) return;

    if (event.key === 'Escape' && this.presentationOpen()) {
      this.presentationOpen.set(false);
    } else if (event.key === 'p' || event.key === 'P') {
      this.presentationOpen.update((open) => !open);
    } else {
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
