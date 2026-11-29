"""Response envelope.

Every route returns a :class:`Response`; every error is rendered as an
:class:`ErrorResponse`. See .claude/rules/response-formatting.md.
"""

from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, Field

from core.context import get_called_uri, get_request_id
from core.status_code import StatusCode


class Response(BaseModel):
    """Successful response.

    A router only passes ``data``; the remaining fields are filled from the
    current request context::

        return Response(data={"name": "Test"})
    """

    data: dict[str, Any] = Field(default_factory=dict)
    status_code: StatusCode = StatusCode.SUCCESS
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))
    called_uri: str = Field(default_factory=get_called_uri)
    request_id: str = Field(default_factory=get_request_id)


class ErrorResponse(Response):
    """Error response: the envelope plus a user readable message.

    Built by the exception handlers, never by a router.
    """

    message: str
