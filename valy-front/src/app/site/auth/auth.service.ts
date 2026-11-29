import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, firstValueFrom, map, of, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiResponse, toError } from '../core/api-error';

export interface User {
  id: string;
  email: string;
  created_at: string;
}

/**
 * Session of the website. The session itself is an httpOnly cookie set by the
 * API: this service only knows who is logged in, from /auth/me or the login
 * answer.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly currentUser = signal<User | null>(null);
  private loaded: Promise<User | null> | undefined;

  readonly user = this.currentUser.asReadonly();
  readonly loggedIn = computed(() => this.currentUser() !== null);

  /** Resolves the current user once; later calls reuse the first answer. */
  ensureLoaded(): Promise<User | null> {
    this.loaded ??= firstValueFrom(
      this.http.get<ApiResponse<{ user: User }>>(`${this.baseUrl}/me`).pipe(
        map((res) => res.data.user),
        // Not logged in (401), not authorized any more (403) or API down.
        catchError(() => of(null)),
        tap((user) => this.currentUser.set(user)),
      ),
    );
    return this.loaded;
  }

  login(email: string, password: string): Observable<User> {
    return this.http
      .post<ApiResponse<{ user: User }>>(`${this.baseUrl}/login`, { email, password })
      .pipe(
        map((res) => res.data.user),
        tap((user) => this.setUser(user)),
        catchError(toError),
      );
  }

  logout(): Observable<void> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/logout`, {}).pipe(
      map(() => undefined),
      // The session may already be gone: forget the user locally anyway.
      catchError(() => of(undefined)),
      tap(() => this.clear()),
    );
  }

  /** Always succeeds for a valid email: the answer does not tell if it is authorized. */
  forgotPassword(email: string): Observable<string> {
    return this.http
      .post<ApiResponse<{ message: string }>>(`${this.baseUrl}/forgot-password`, { email })
      .pipe(
        map((res) => res.data.message),
        catchError(toError),
      );
  }

  resetPassword(token: string, password: string): Observable<string> {
    return this.http
      .post<ApiResponse<{ message: string }>>(`${this.baseUrl}/reset-password`, {
        token,
        password,
      })
      .pipe(
        map((res) => res.data.message),
        // Every session was revoked by the API.
        tap(() => this.clear()),
        catchError(toError),
      );
  }

  /** Forgets the user, e.g. when the API answers that the session expired. */
  clear(): void {
    this.setUser(null);
  }

  private setUser(user: User | null): void {
    this.currentUser.set(user);
    this.loaded = Promise.resolve(user);
  }
}
