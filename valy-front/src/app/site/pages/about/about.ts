import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'site-about',
  imports: [MatCardModule],
  template: `
    <mat-card appearance="outlined">
      <mat-card-header>
        <mat-card-title>About Valy</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <p>Placeholder page. Replace it with the real content of the website.</p>
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    :host {
      display: block;
      max-width: 800px;
      margin: 0 auto;
      padding: 64px clamp(16px, 4vw, 48px);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class About {}
