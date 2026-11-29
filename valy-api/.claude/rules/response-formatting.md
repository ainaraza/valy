- Response always carry "data" wrapper
- Inside the data, you put the dictionary passed in the router (ex: {"name": "Test"} becomes: {"data": {"name": "test"}})
- Appart from data, you will log:
  - status_code
  - timestamp
  - called_uri
  - request_id
- These are all in the base Response class (responses/base.py)

## How it is filled

- The router passes `data` only: `return Response(data=user.model_dump())`.
  `status_code`, `timestamp`, `called_uri` and `request_id` fill themselves
  from the request context, so no route has to carry them around.
- `status_code` is a `StatusCode` member (see error-catalog.md), never a raw
  string and never an HTTP integer. A successful response is `SUCCESS`.
- `request_id` is generated per request by `RequestContextMiddleware`, returned
  in the `X-Request-ID` header too, and written to every log line of that
  request. An inbound `X-Request-ID` is honoured, so a caller can propagate its
  own.

## Errors

- Error responses use `ErrorResponse`: the same envelope plus `message`, the
  user readable text of the exception. `data` carries the error data, `{}` when
  there is none.
- `ErrorResponse` is built by the handlers in `core/handlers.py`, never by a
  router.
- The HTTP status is the one the exception declares; the envelope shape is the
  same for a success, a raised exception, a validation failure, an unknown
  route and an unhandled crash.
