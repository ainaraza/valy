import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

@Component({
  selector: 'pres-problem-solution-slide',
  imports: [Slide, MatCardModule, MatIconModule],
  template: `
    <pres-slide heading="Problem → Solution">
      <div class="columns">
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-icon mat-card-avatar>report_problem</mat-icon>
            <mat-card-title>The problem</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Describe the pain point your audience recognises.</p>
          </mat-card-content>
        </mat-card>
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-icon mat-card-avatar>lightbulb</mat-icon>
            <mat-card-title>Our solution</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Explain how Valy solves it, in one or two sentences.</p>
          </mat-card-content>
        </mat-card>
      </div>
    </pres-slide>
  `,
  styles: `
    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
    }

    mat-card-content p {
      font: var(--mat-sys-title-large);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProblemSolutionSlide {}
