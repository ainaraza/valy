"""Per request context.

The response envelope and the log records both need the request id and the
called uri. Holding them in context variables keeps them out of every
function signature: a router only ever passes ``data``.
"""

from contextvars import ContextVar

_request_id: ContextVar[str] = ContextVar("request_id", default="")
_called_uri: ContextVar[str] = ContextVar("called_uri", default="")


def set_request_context(request_id: str, called_uri: str) -> list:
    """Bind the current request and return the tokens needed to unbind it."""
    return [
        _request_id.set(request_id),
        _called_uri.set(called_uri),
    ]


def reset_request_context(tokens: list) -> None:
    """Unbind the context variables bound by ``set_request_context``."""
    request_id_token, called_uri_token = tokens
    _request_id.reset(request_id_token)
    _called_uri.reset(called_uri_token)


def get_request_id() -> str:
    """Return the current request id, or an empty string outside a request."""
    return _request_id.get()


def get_called_uri() -> str:
    """Return the current called uri, or an empty string outside a request."""
    return _called_uri.get()
