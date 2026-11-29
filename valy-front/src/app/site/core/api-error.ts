import { HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

/** Envelope of every valy-api response. */
export interface ApiResponse<T> {
  data: T;
  status_code: string;
  timestamp: string;
  called_uri: string;
  request_id: string;
  message?: string;
}

/** Turns an HTTP failure into an Error carrying the API's user readable message. */
export function toError(err: HttpErrorResponse): Observable<never> {
  const message =
    err.status === 0
      ? 'Cannot reach the server. Check that the API is running.'
      : ((err.error as Partial<ApiResponse<unknown>> | null)?.message ??
        'An unexpected error occurred, please try again later.');
  return throwError(() => new Error(message));
}
