import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { Slide } from '../slide';

@Component({
  selector: 'pres-agenda-slide',
  imports: [Slide, MatListModule, MatIconModule],
  template: `
    <pres-slide heading="Agenda">
      <mat-list>
        @for (item of items; track item.label) {
          <mat-list-item>
            <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
            <span matListItemTitle>{{ item.label }}</span>
          </mat-list-item>
        }
      </mat-list>
    </pres-slide>
  `,
  styles: `
    mat-list-item {
      --mat-list-list-item-label-text-font: var(--mat-sys-headline-small-font);
      --mat-list-list-item-label-text-size: var(--mat-sys-headline-small-size);
      --mat-list-list-item-one-line-container-height: 72px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaSlide {
  protected readonly items = [
    { icon: 'report_problem', label: 'The problem' },
    { icon: 'lightbulb', label: 'Our solution' },
    { icon: 'play_circle', label: 'Live demo' },
    { icon: 'forum', label: 'Questions' },
  ];
}
