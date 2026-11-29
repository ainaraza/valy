"""Application status codes.

Single source of truth for the ``status_code`` field carried by every
response. See .claude/rules/error-catalog.md before adding a new member.
"""

from enum import Enum


class StatusCode(str, Enum):
    """Custom, user facing status codes.

    The ``str`` mixin makes the members serialise as their own value, so
    ``StatusCode.SUCCESS`` is rendered as ``"SUCCESS"`` in the payload.
    """

    SUCCESS = "SUCCESS"
    VALIDATION_EXCEPTION = "VALIDATION_EXCEPTION"
    UNAUTHORIZED_EXCEPTION = "UNAUTHORIZED_EXCEPTION"
    FORBIDDEN_EXCEPTION = "FORBIDDEN_EXCEPTION"
    NOT_FOUND_EXCEPTION = "NOT_FOUND_EXCEPTION"
    DATABASE_EXCEPTION = "DATABASE_EXCEPTION"
    EXTERNAL_SERVICE_EXCEPTION = "EXTERNAL_SERVICE_EXCEPTION"
    INTERNAL_EXCEPTION = "INTERNAL_EXCEPTION"
