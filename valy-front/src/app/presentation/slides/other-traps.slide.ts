import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

interface Trap {
  icon: string;
  title: string;
  question: string;
  failure: string;
  /** Shown live during the talk; the others are only mentioned. */
  live?: boolean;
}

@Component({
  selector: 'pres-other-traps-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide kicker="3 · Les défis" heading="Les autres pièges">
      <div class="traps">
        @for (trap of traps; track trap.title) {
          <div class="trap">
            <header>
              <mat-icon>{{ trap.icon }}</mat-icon>
              <h3>{{ trap.title }}</h3>
              @if (trap.live) {
                <span class="live">en direct</span>
              }
            </header>
            <p class="question">« {{ trap.question }} »</p>
            <p class="failure">{{ trap.failure }}</p>
          </div>
        }
      </div>
    </pres-slide>
  `,
  styles: `
    .traps {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .trap {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 20px;
      border-radius: 16px;
      background: var(--mat-sys-surface-container);
    }

    header {
      display: flex;
      align-items: center;
      gap: 12px;

      mat-icon {
        color: var(--mat-sys-error);
      }
    }

    h3 {
      margin: 0;
      font: var(--mat-sys-title-large);
      font-weight: 600;
    }

    .live {
      margin-left: auto;
      padding: 2px 10px;
      border-radius: 999px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
      font: var(--mat-sys-label-large);
    }

    p {
      margin: 0;
    }

    .question {
      font: var(--mat-sys-title-medium);
      font-style: italic;
    }

    .failure {
      font: var(--mat-sys-body-large);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OtherTrapsSlide {
  protected readonly traps: Trap[] = [
    {
      icon: 'difference',
      title: 'Versions contradictoires',
      question: 'Combien de jours de télétravail par semaine puis-je faire ?',
      failure: 'Avec la politique 2024 ajoutée : il mélange 2 jours (abrogé) et 3 jours (actuel).',
      live: true,
    },
    {
      icon: 'group',
      title: 'Ambiguïté',
      question: 'Quelle est l’adresse e-mail de Camille ?',
      failure: 'Il y a deux Camille. Il en choisit une sans le dire.',
      live: true,
    },
    {
      icon: 'event',
      title: 'Piège temporel',
      question: 'Quelle sera l’adresse du bureau parisien en février 2027 ?',
      failure: 'Il ne connaît pas la date du jour : il peut donner l’adresse qui ne sera plus valable.',
    },
    {
      icon: 'functions',
      title: 'Comptage',
      question: 'Combien de collaborateurs sont en full remote, et où ?',
      failure: 'Il faut tout l’annuaire, il n’en lit que 20 morceaux : le compte peut être faux.',
    },
  ];
}
