import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatPanel } from './chat-panel/chat-panel';
import { AssistantStore } from './data/assistant.store';
import { DocumentsPanel } from './documents-panel/documents-panel';
import { ExplainPanel } from './explain-panel/explain-panel';

/**
 * RAG page: upload documents on the left, ask questions about them in the
 * middle. Explaining an answer opens a third column on wide screens, and a
 * panel over the conversation on narrower ones.
 */
@Component({
  selector: 'site-assistant',
  imports: [DocumentsPanel, ChatPanel, ExplainPanel],
  providers: [AssistantStore],
  template: `
    <site-documents-panel class="panel" />
    <site-chat-panel class="panel" />
    @if (store.explained()) {
      <site-explain-panel class="panel explain" />
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(280px, 360px) 1fr;
      gap: 24px;
      box-sizing: border-box;
      max-width: 1400px;
      width: 100%;
      // Fill the viewport below the shell bar and the site header.
      height: calc(100dvh - var(--shell-bar-height) - 65px);
      min-height: 520px;
      margin: 0 auto;
      padding: 24px clamp(16px, 4vw, 48px);
    }

    .panel {
      box-sizing: border-box;
      min-height: 0;
      padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      background: var(--mat-sys-surface-container-lowest);
    }

    // Wide screens: the explanation is a third column.
    @media (min-width: 1200px) {
      :host(.explaining) {
        grid-template-columns: minmax(240px, 300px) minmax(360px, 1fr) minmax(440px, 1.15fr);
        gap: 16px;
        max-width: 1920px;
      }
    }

    // Narrower screens: the explanation slides over the conversation, below the
    // presentation bar (whose drawer stays above it).
    @media (max-width: 1199px) {
      .explain {
        position: fixed;
        top: var(--shell-bar-height);
        right: 0;
        bottom: 0;
        z-index: 100;
        width: min(100%, 640px);
        border-radius: 16px 0 0 16px;
        background: var(--mat-sys-surface-container-lowest);
        box-shadow: var(--mat-sys-level3);
        animation: slide-in 160ms ease-out;
      }
    }

    @keyframes slide-in {
      from {
        transform: translateX(24px);
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .explain {
        animation: none;
      }
    }

    @media (max-width: 800px) {
      :host {
        grid-template-columns: 1fr;
        grid-template-rows: auto minmax(480px, 1fr);
        height: auto;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.explaining]': 'store.explained() !== null',
  },
})
export class Assistant {
  protected readonly store = inject(AssistantStore);
}
