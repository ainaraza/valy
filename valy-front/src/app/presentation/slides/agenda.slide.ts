import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

@Component({
  selector: 'pres-agenda-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide heading="Programme">
      <ol class="steps">
        @for (item of items; track item.label; let i = $index) {
          <li>
            <span class="number">{{ i + 1 }}</span>
            <mat-icon>{{ item.icon }}</mat-icon>
            <span class="label">{{ item.label }}</span>
            <span class="detail">{{ item.detail }}</span>
          </li>
        }
      </ol>
    </pres-slide>
  `,
  styles: `
    .steps {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: grid;
      grid-template-columns: 48px 40px auto 1fr;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-radius: 16px;
      background: var(--mat-sys-surface-container);
    }

    .number {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary);
      font: var(--mat-sys-title-medium);
    }

    mat-icon {
      color: var(--mat-sys-primary);
    }

    .label {
      font: var(--mat-sys-headline-small);
    }

    .detail {
      font: var(--mat-sys-body-large);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaSlide {
  protected readonly items = [
    { icon: 'school', label: 'Le RAG', detail: 'pourquoi et comment' },
    { icon: 'play_circle', label: 'La démo', detail: 'Valy sans puis avec documents' },
    { icon: 'warning', label: 'Les défis', detail: 'essayons de le mettre en défaut' },
    { icon: 'build', label: 'Les solutions', detail: 'ce qu’il faudrait faire' },
  ];
}
