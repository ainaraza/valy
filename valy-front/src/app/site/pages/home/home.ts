import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-home',
  imports: [RouterLink, MatButtonModule, MatCardModule, MatIconModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly features = [
    { icon: 'bolt', title: 'Feature one', text: 'A short placeholder describing the first feature.' },
    { icon: 'insights', title: 'Feature two', text: 'A short placeholder describing the second feature.' },
    { icon: 'lock', title: 'Feature three', text: 'A short placeholder describing the third feature.' },
  ];
}
