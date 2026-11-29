import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';

import { AssistantStore } from '../data/assistant.store';
import { Source } from '../data/rag.models';
import { MarkdownPipe, citedIndexes } from '../markdown.pipe';

/**
 * Conversation: each question and its answer, rendered as Markdown with its
 * sources. The steps behind an answer open in the explain panel.
 */
@Component({
  selector: 'site-chat-panel',
  imports: [
    DecimalPipe,
    FormsModule,
    CdkTextareaAutosize,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MarkdownPipe,
  ],
  templateUrl: './chat-panel.html',
  styleUrl: './chat-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPanel {
  protected readonly store = inject(AssistantStore);
  protected readonly question = signal('');

  protected readonly suggestions = [
    'Summarize the main points of the documents.',
    'What are the key dates or deadlines mentioned?',
    'List the definitions given in the documents.',
  ];

  private readonly thread = viewChild.required<ElementRef<HTMLElement>>('thread');

  constructor() {
    // Keep the latest message in view.
    afterRenderEffect(() => {
      // The last answer arriving, or its progress, scrolls too.
      const last = this.store.exchanges().at(-1)?.pipeline;
      last?.answer();
      last?.failure();
      last?.running();
      const el = this.thread().nativeElement;
      el.scrollTop = el.scrollHeight;
    });
  }

  protected send(): void {
    const text = this.question().trim();
    if (!text || this.store.asking()) return;
    this.question.set('');
    void this.store.ask(text);
  }

  protected onKeydown(event: KeyboardEvent): void {
    // Enter sends, Shift+Enter inserts a new line.
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  protected ask(suggestion: string): void {
    this.question.set(suggestion);
    this.send();
  }

  /** Sources cited in the answer first, the other retrieved ones after. */
  protected sortedSources(
    answer: string,
    sources: readonly Source[],
  ): { source: Source; cited: boolean }[] {
    const cited = citedIndexes(answer);
    return sources
      .map((source) => ({ source, cited: cited.has(source.index) }))
      .sort((a, b) => Number(b.cited) - Number(a.cited) || a.source.index - b.source.index);
  }
}
