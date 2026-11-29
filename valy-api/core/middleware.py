"""Request scoped middleware."""

from uuid import uuid4

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response as StarletteResponse

from core.context import reset_request_context, set_request_context
from core.handlers import handle_unexpected_error

REQUEST_ID_HEADER = "X-Request-ID"


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Bind the request id and the called uri for the whole request."""

    async def dispatch(self, request: Request, call_next) -> StarletteResponse:
        request_id = request.headers.get(REQUEST_ID_HEADER) or uuid4().hex
        tokens = set_request_context(request_id, request.url.path)

        try:
            response = await call_next(request)
        except Exception as exc:
            # Starlette handles an unhandled exception above this middleware,
            # where the context is already gone. Formatting it here keeps the
            # request id in both the response and the logged stack trace.
            response = await handle_unexpected_error(request, exc)
        finally:
            reset_request_context(tokens)

        response.headers[REQUEST_ID_HEADER] = request_id
        return response
