import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * Top bar with a full-page panel that slides down over the page.
 * Purely presentational: the panel content is projected, so it knows
 * nothing about what it displays.
 */
@Component({
  selector: 'app-presentation-drawer',
  imports: [MatToolbarModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './presentation-drawer.html',
  styleUrl: './presentation-drawer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.open]': 'open()',
  },
})
export class PresentationDrawer {
  readonly open = model(false);
  /** Short status shown next to the toggle (e.g. the current slide). */
  readonly status = input('');

  toggle(): void {
    this.open.update((open) => !open);
  }
}
