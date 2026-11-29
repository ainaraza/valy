import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { ApiResponse, toError } from '../../../core/api-error';
import {
  Answer,
  ChunkProbe,
  ChunkVector,
  DocumentStepKey,
  DocumentStepResult,
  DocumentSteps,
  GeneratedAnswer,
  Prompt,
  QuestionVector,
  RagDocument,
  Ranking,
  Reformulation,
  Similarity,
} from './rag.models';

/** HTTP access to the RAG endpoints of valy-api. Unwraps the response envelope. */
@Injectable({ providedIn: 'root' })
export class RagApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  listDocuments(): Observable<RagDocument[]> {
    return this.http
      .get<ApiResponse<{ documents: RagDocument[] }>>(`${this.baseUrl}/documents`)
      .pipe(
        map((res) => res.data.documents),
        catchError(toError),
      );
  }

  /** In detailed mode, the processing is left to the manual steps. */
  uploadDocument(file: File, detailed = false): Observable<RagDocument> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http
      .post<ApiResponse<RagDocument>>(`${this.baseUrl}/documents`, body, {
        params: { detailed },
      })
      .pipe(
        map((res) => res.data),
        catchError(toError),
      );
  }

  deleteDocument(id: string): Observable<void> {
    return this.http.delete<ApiResponse<{ id: string }>>(`${this.baseUrl}/documents/${id}`).pipe(
      map(() => undefined),
      catchError(toError),
    );
  }

  getDocumentSteps(id: string): Observable<DocumentSteps> {
    return this.unwrap(this.http.get<ApiResponse<DocumentSteps>>(this.stepsUrl(id)));
  }

  runDocumentStep<T>(id: string, step: DocumentStepKey): Observable<DocumentStepResult<T>> {
    return this.unwrap(
      this.http.post<ApiResponse<DocumentStepResult<T>>>(`${this.stepsUrl(id)}/${step}`, {}),
    );
  }

  getChunkVector(id: string, chunkIndex: number): Observable<ChunkVector> {
    return this.unwrap(
      this.http.get<ApiResponse<ChunkVector>>(
        `${this.baseUrl}/documents/${id}/vectors/${chunkIndex}`,
      ),
    );
  }

  /** Score every chunk of a document against a question, as the chat search does. */
  probeChunks(id: string, question: string): Observable<ChunkProbe> {
    return this.unwrap(
      this.http.post<ApiResponse<ChunkProbe>>(`${this.baseUrl}/documents/${id}/probe`, {
        question,
      }),
    );
  }

  reformulate(question: string): Observable<Reformulation> {
    return this.chatStep('reformulate', { question });
  }

  embedQuestion(text: string): Observable<QuestionVector> {
    return this.chatStep('embed', { text });
  }

  /** `text` feeds the keyword half of the hybrid search. */
  similarity(embedding: number[], documentIds: string[], text: string): Observable<Similarity> {
    return this.chatStep('similarity', { embedding, document_ids: documentIds, text });
  }

  rank(candidates: RankCandidate[], topK: number, minScore: number): Observable<Ranking> {
    return this.chatStep('rank', { candidates, top_k: topK, min_score: minScore });
  }

  buildPrompt(question: string, chunks: ScoredId[]): Observable<Prompt> {
    return this.chatStep('prompt', { question, chunks });
  }

  generateAnswer(instructions: string, input: string): Observable<GeneratedAnswer> {
    return this.chatStep('answer', { instructions, input });
  }

  ask(question: string, documentIds: string[]): Observable<Answer> {
    return this.http
      .post<ApiResponse<Answer>>(`${this.baseUrl}/chat`, {
        question,
        document_ids: documentIds,
      })
      .pipe(
        map((res) => res.data),
        catchError(toError),
      );
  }

  private stepsUrl(id: string): string {
    return `${this.baseUrl}/documents/${id}/steps`;
  }

  private chatStep<T>(step: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.post<ApiResponse<T>>(`${this.baseUrl}/chat/steps/${step}`, body));
  }

  private unwrap<T>(request: Observable<ApiResponse<T>>): Observable<T> {
    return request.pipe(
      map((res) => res.data),
      catchError(toError),
    );
  }
}

/** A chunk id and its similarity score. */
export interface ScoredId {
  chunk_id: string;
  score: number;
}

/** A chunk to rank, with its ranks from the similarity step. */
export interface RankCandidate extends ScoredId {
  vector_rank: number;
  keyword_score: number;
  keyword_rank: number | null;
}
