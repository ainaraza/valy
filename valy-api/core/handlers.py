"""Exception handlers.

Registered once, from api.py. They guarantee that every response leaving the
application carries the standard envelope, including the ones FastAPI and
Starlette raise themselves.
"""

import logging

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from starlette.requests import Request

from core.status_code import StatusCode
from exceptions.base import AppException
from responses.base import ErrorResponse

logger = logging.getLogger(__name__)

_GENERIC_MESSAGE = "An unexpected error occurred, please try again later."


def _render(status_code: StatusCode, message: str, http_status: int,
            data: dict | None = None) -> JSONResponse:
    """Serialise an :class:`ErrorResponse` into a JSON HTTP response."""
    body = ErrorResponse(
        data=data or {},
        status_code=status_code,
        message=message,
    )
    return JSONResponse(status_code=http_status, content=body.model_dump(mode="json"))


async def handle_app_exception(_: Request, exc: AppException) -> JSONResponse:
    """Format any exception the application raised on purpose."""
    logger.warning(
        exc.message,
        extra={"status_code": exc.status_code.value, "error_data": exc.data},
    )
    return _render(exc.status_code, exc.message, exc.http_status, exc.data)


async def handle_validation_error(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    """Format the input validation errors raised by FastAPI."""
    logger.warning(
        "Request validation failed",
        extra={"status_code": StatusCode.VALIDATION_EXCEPTION.value},
    )
    return _render(
        StatusCode.VALIDATION_EXCEPTION,
        "The request is invalid.",
        422,
        {"errors": exc.errors()},
    )


async def handle_http_exception(_: Request, exc: HTTPException) -> JSONResponse:
    """Format the exceptions Starlette raises: unknown route, wrong method."""
    status_code = (
        StatusCode.NOT_FOUND_EXCEPTION
        if exc.status_code == 404
        else StatusCode.INTERNAL_EXCEPTION
    )
    logger.warning(str(exc.detail), extra={"status_code": status_code.value})
    return _render(status_code, str(exc.detail), exc.status_code)


async def handle_unexpected_error(_: Request, __: Exception) -> JSONResponse:
    """Format anything that was not anticipated.

    The cause is logged with its stack trace, never sent to the caller: the
    request id carried by the envelope is what ties the two together.
    """
    logger.exception(
        "Unhandled exception",
        extra={"status_code": StatusCode.INTERNAL_EXCEPTION.value},
    )
    return _render(StatusCode.INTERNAL_EXCEPTION, _GENERIC_MESSAGE, 500)


def register_exception_handlers(app: FastAPI) -> None:
    """Attach every exception handler to the application."""
    app.add_exception_handler(AppException, handle_app_exception)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    app.add_exception_handler(HTTPException, handle_http_exception)

    # Safety net only: an unhandled exception is normally caught by
    # RequestContextMiddleware, which calls the same handler while the request
    # context is still bound, so the request id reaches the caller and the log.
    app.add_exception_handler(Exception, handle_unexpected_error)
