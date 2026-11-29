import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatSliderModule } from '@angular/material/slider';
import { Slide } from '../slide';

@Component({
  selector: 'pres-live-demo-slide',
  imports: [Slide, MatSliderModule],
  template: `
    <pres-slide heading="Slides are live components">
      <p>Anything Angular can render works on a slide — try the slider:</p>
      <mat-slider min="1" max="100" discrete>
        <input matSliderThumb [value]="value()" (valueChange)="value.set($event)" />
      </mat-slider>
      <p class="result">{{ value() }}² = {{ value() * value() }}</p>
    </pres-slide>
  `,
  styles: `
    mat-slider {
      width: min(100%, 480px);
    }

    .result {
      font: var(--mat-sys-display-small);
      color: var(--mat-sys-tertiary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveDemoSlide {
  protected readonly value = signal(42);
}
