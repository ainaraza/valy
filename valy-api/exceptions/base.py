"""Base application exception.

Every exception raised by the application derives from ``AppException`` so
the handlers can format it into the standard response. See
.claude/rules/exception.md.
"""

from datetime import UTC, datetime

from core.status_code import StatusCode


class AppException(Exception):
    """Base class of every application exception.

    Subclasses bind a :class:`StatusCode` and the HTTP status to answer with;
    callers only provide the user readable message and, optionally, the error
    data::

        raise DatabaseException("No database credentials found")
    """

    status_code: StatusCode = StatusCode.INTERNAL_EXCEPTION
    http_status: int = 500

    def __init__(self, message: str, data: dict | None = None) -> None:
        super().__init__(message)
        self.timestamp = datetime.now(UTC)
        self.message = message
        self.data = data or {}
