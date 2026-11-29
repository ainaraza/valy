"""Shared OpenAI client.

One client for the whole process, so its HTTP connection pool is reused by
the embedding and the LLM services.
"""

from functools import lru_cache

from openai import (
    APIError,
    APIStatusError,
    AsyncOpenAI,
    AuthenticationError,
    NotFoundError,
    OpenAIError,
    PermissionDeniedError,
    RateLimitError,
)

from core.config import settings
from exceptions.common import ExternalServiceException


# Codes OpenAI sends with a 429 when the account has no credit left: retrying
# does not help, unlike a real rate limit.
_NO_CREDIT_CODES = frozenset({"insufficient_quota", "credit_balance_exhausted"})


@lru_cache(maxsize=1)
def _client(api_key: str) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=api_key)


def get_openai_client() -> AsyncOpenAI:
    """Return the OpenAI client.

    Raises:
        ExternalServiceException: no OpenAI API key is configured.
    """
    api_key = settings.openai_api_key.get_secret_value()
    if not api_key:
        raise ExternalServiceException(
            "The AI provider is not configured.", {"setting": "OPENAI_API_KEY"}
        )
    return _client(api_key)


def to_external_service_exception(
    exc: OpenAIError, default_message: str, model: str
) -> ExternalServiceException:
    """Translate an OpenAI failure, keeping its code so the cause is visible.

    The SDK has already retried rate limits and server errors (twice, with
    backoff) when this is called.
    """
    code = exc.code if isinstance(exc, APIError) else None
    data = {"provider": "openai", "error_type": type(exc).__name__, "code": code}
    if isinstance(exc, APIStatusError):
        data["http_status"] = exc.status_code

    if code in _NO_CREDIT_CODES:
        message = "The AI provider account has no remaining credit."
    elif isinstance(exc, RateLimitError):
        message = "The AI service is busy, please try again in a moment."
    elif isinstance(exc, AuthenticationError):
        message = "The AI provider rejected the configured API key."
    elif isinstance(exc, PermissionDeniedError | NotFoundError):
        message = "The configured AI model is not available."
        data["model"] = model
    else:
        message = default_message

    return ExternalServiceException(message, data)
