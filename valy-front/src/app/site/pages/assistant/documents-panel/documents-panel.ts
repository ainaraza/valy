import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AssistantStore } from '../data/assistant.store';
import { MANUAL_STATUSES, RagDocument, SUPPORTED_EXTENSIONS } from '../data/rag.models';
import { DocumentInspector, DocumentInspectorData } from '../pipeline/document-inspector';

/** Upload zone and list of the documents, with the selection used to scope questions. */
@Component({
  selector: 'site-documents-panel',
  imports: [
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    MatTooltipModule,
  ],
  templateUrl: './documents-panel.html',
  styleUrl: './documents-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsPanel {
  protected readonly store = inject(AssistantStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  protected readonly accept = SUPPORTED_EXTENSIONS.join(',');
  protected readonly dragging = signal(false);

  protected readonly statusLabels: Record<RagDocument['status'], string> = {
    pending: 'Queued',
    processing: 'Processing',
    uploaded: 'Uploaded',
    converted: 'Converted',
    chunked: 'Chunked',
    embedded: 'Embedded',
    ready: 'Ready',
    failed: 'Failed',
  };

  protected onFilesPicked(input: HTMLInputElement): void {
    void this.upload(Array.from(input.files ?? []));
    // Allow picking the same file again.
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    void this.upload(Array.from(event.dataTransfer?.files ?? []));
  }

  /** A document waiting for its next manual step. */
  protected isPaused(document: RagDocument): boolean {
    return MANUAL_STATUSES.includes(document.status);
  }

  protected canInspect(document: RagDocument): boolean {
    return document.status !== 'pending' && document.status !== 'processing';
  }

  protected inspect(document: RagDocument): void {
    this.dialog.open<DocumentInspector, DocumentInspectorData>(DocumentInspector, {
      data: { documentId: document.id },
      // The inspector uses the page's store.
      injector: this.injector,
      position: { top: '0', right: '0' },
      width: 'min(1100px, 100vw)',
      maxWidth: '100vw',
      height: '100dvh',
      panelClass: 'inspector-panel',
      autoFocus: 'dialog',
    });
  }

  private async upload(files: File[]): Promise<void> {
    const detailed = await this.store.upload(files);
    // In detailed mode, go straight to the steps of the (first) new document.
    if (detailed.length > 0) this.inspect(detailed[0]);
  }

  protected remove(document: RagDocument): void {
    if (confirm(`Delete "${document.filename}"? Its content will no longer be searchable.`)) {
      void this.store.remove(document);
    }
  }
}
