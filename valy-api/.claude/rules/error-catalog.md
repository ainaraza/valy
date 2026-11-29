# Error catalog

`StatusCode` in `core/status_code.py` is the single source of truth for the
`status_code` field of every response. Never invent a code string inline.

| StatusCode | Exception class | HTTP | Raised when |
|---|---|---|---|
| `SUCCESS` | — | 200 | The default of a successful `Response` |
| `VALIDATION_EXCEPTION` | `ValidationException` | 422 | Input rejected, by FastAPI or by a business rule |
| `UNAUTHORIZED_EXCEPTION` | `UnauthorizedException` | 401 | Not logged in, wrong credentials, expired or invalid session or reset token |
| `FORBIDDEN_EXCEPTION` | `ForbiddenException` | 403 | Logged in, but the email is no longer in `AUTHORIZED_EMAILS` |
| `NOT_FOUND_EXCEPTION` | `NotFoundException` | 404 | The requested resource does not exist, or the route is unknown |
| `DATABASE_EXCEPTION` | `DatabaseException` | 500 | The database is unreachable, misconfigured, or returned an error |
| `EXTERNAL_SERVICE_EXCEPTION` | `ExternalServiceException` | 502 | A third party service (OpenAI: LLM, embeddings) failed or is not configured |
| `INTERNAL_EXCEPTION` | `InternalException` | 500 | Anything else, including unhandled exceptions |

## Adding a code

1. Add the member to `StatusCode`.
2. Add its exception class in `exceptions/common.py`, subclassing
   `AppException` and binding `status_code` and `http_status`.
3. Add the row to the table above.

Reuse an existing code whenever it fits: a code exists so a client can branch
on it, and a catalog nobody can hold in their head defeats that.
