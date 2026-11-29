"""Concrete application exceptions.

One class per status code. See .claude/rules/error-catalog.md.
"""

from core.status_code import StatusCode
from exceptions.base import AppException


class ValidationException(AppException):
    """The input is syntactically valid but rejected by a business rule."""

    status_code = StatusCode.VALIDATION_EXCEPTION
    http_status = 422


class UnauthorizedException(AppException):
    """Not logged in, wrong credentials, or an expired or invalid token."""

    status_code = StatusCode.UNAUTHORIZED_EXCEPTION
    http_status = 401


class ForbiddenException(AppException):
    """Logged in, but the account is not allowed to perform the action."""

    status_code = StatusCode.FORBIDDEN_EXCEPTION
    http_status = 403


class NotFoundException(AppException):
    """The requested resource does not exist."""

    status_code = StatusCode.NOT_FOUND_EXCEPTION
    http_status = 404


class DatabaseException(AppException):
    """The database is unreachable, misconfigured or returned an error."""

    status_code = StatusCode.DATABASE_EXCEPTION
    http_status = 500


class ExternalServiceException(AppException):
    """A third party service (LLM, embeddings) failed or is not configured."""

    status_code = StatusCode.EXTERNAL_SERVICE_EXCEPTION
    http_status = 502


class InternalException(AppException):
    """Anything else that prevents the request from completing."""

    status_code = StatusCode.INTERNAL_EXCEPTION
    http_status = 500
