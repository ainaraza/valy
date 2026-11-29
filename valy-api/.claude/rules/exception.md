- Exceptions should follow a same class (derive all from the AppException base class in exceptions/base.py)
- The attributes will be:
  - timestamp
  - message: user readable message
  - status_code (custom status code like DATABASE_EXCEPTION)
  - data (object of error data, can be empty)
- When there is an exception in the code (usecase or inside service of the usecase), it will be raised accordingly (ex: Raise DatabaseException("No database credentials found"), and it will be formatted accordingly at the response)

## Writing one

- `status_code` and `http_status` are class attributes bound by the subclass;
  `message` and the optional `data` are passed by the caller:
  `raise NotFoundException(f"User {user_id} not found", {"user_id": user_id})`.
- `status_code` is always a `StatusCode` member. Concrete exceptions live in
  `exceptions/common.py`; see error-catalog.md before adding one.
- `message` is read by a user: no stack trace, no sql, no internal path, no
  secret. What the caller needs to know goes in `data`.

## Raising and catching

- Raise as close to the cause as possible, inside the service or the usecase.
  Do not return an error value, and do not return a `Response` from a service.
- Do not catch an `AppException` just to log it or re-raise it: the handlers
  in `core/handlers.py` already log it and format it.
- Catch a third party exception only to translate it:
  `except DriverError as exc: raise DatabaseException("...", {...}) from exc`.
- Anything that escapes is caught by the middleware, logged with its stack
  trace, and answered as `INTERNAL_EXCEPTION` with a generic message: the
  caller gets the `request_id`, never the cause.
