import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Slide } from '../slide';

interface Folder {
  name: string;
  content: string;
  /** Held back on purpose, for the challenges. */
  later?: boolean;
}

@Component({
  selector: 'pres-upload-slide',
  imports: [Slide, MatIconModule],
  template: `
    <pres-slide kicker="2 · La démo" heading="On donne les documents à Valy">
      <p>
        ValyFictif : une entreprise <strong>fictive</strong> de 54 personnes, à Lyon et Paris.
        Pendant qu’on parle, Valy lit, découpe et vectorise chaque fichier.
      </p>
      <ul class="folders">
        @for (folder of folders; track folder.name) {
          <li [class.later]="folder.later">
            <mat-icon>{{ folder.later ? 'lock' : 'folder' }}</mat-icon>
            <div>
              <strong>{{ folder.name }}</strong>
              <span>{{ folder.content }}</span>
            </div>
          </li>
        }
      </ul>
      <p class="note">
        <mat-icon>schedule</mat-icon>
        Gardés pour plus tard : l’ancienne politique de télétravail (2024) et le dossier confidentiel.
      </p>
    </pres-slide>
  `,
  styles: `
    p {
      margin: 0;
    }

    .folders {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      gap: 12px;
      padding: 16px;
      border-radius: 16px;
      background: var(--mat-sys-surface-container);

      mat-icon {
        flex: none;
        color: var(--mat-sys-primary);
      }

      strong {
        display: block;
        font: var(--mat-sys-title-medium);
        font-weight: 600;
      }

      span {
        font: var(--mat-sys-body-medium);
        color: var(--mat-sys-on-surface-variant);
      }

      &.later {
        border: 2px dashed var(--mat-sys-outline);
        background: none;

        mat-icon {
          color: var(--mat-sys-error);
        }
      }
    }

    .note {
      display: flex;
      align-items: center;
      gap: 8px;
      font: var(--mat-sys-body-large);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UploadSlide {
  protected readonly folders: Folder[] = [
    { name: 'Présentation', content: 'entreprise, organigramme, glossaire' },
    { name: 'Collaborateurs', content: 'annuaire, fiches, prestataires' },
    { name: 'RH', content: 'télétravail, congés, rémunération…' },
    { name: 'Politiques', content: 'sécurité, RGPD, charte IA…' },
    { name: 'Communications', content: 'mémos et annonces internes' },
    { name: 'Confidentiel', content: 'salaires, réorganisation, CA…', later: true },
  ];
}
