# Logging

- Get a logger per module: `logger = logging.getLogger(__name__)`. Never call
  `print`, never call `logging.info` on the root logger directly.
- `setup_logging()` is called once, in `api.py`. It renders one JSON object per
  line and injects the current `request_id` and `called_uri` into every record,
  so nothing has to pass them around.
- Structured values go through `extra=`, not string formatting:
  `logger.info("User retrieved", extra={"user_id": user_id})`.
- Exceptions are logged by the handlers in `core/handlers.py`, with their stack
  trace. Do not log an exception at the point you raise it: raising it is
  enough, and logging twice makes the real cause harder to find.
- Never log a secret, a token, a password, or a full request body. Log
  identifiers instead.
- The level comes from `LOG_LEVEL`. `INFO` for a business event worth keeping,
  `WARNING` for a handled `AppException`, `ERROR` only for what nobody
  anticipated.
- Uvicorn access lines are emitted outside the request context, so their
  `request_id` is empty by design. The application lines carry it.
