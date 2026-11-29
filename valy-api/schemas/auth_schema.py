"""Pydantic models of the authentication context.

``*Request`` models are the input contract of a usecase, and the body of the
matching route; the remaining models describe the data a usecase or a
service returns.
"""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, EmailStr, Field

from core.config import settings
from schemas.user_schema import UserData

_PASSWORD_MAX_LENGTH = 128


def _normalise_email(email: str) -> str:
    return email.strip().lower()


# Emails are compared lowercased with ``settings.authorized_emails``.
NormalisedEmail = Annotated[EmailStr, AfterValidator(_normalise_email)]


class LoginRequest(BaseModel):
    """Input of the "log in" usecase."""

    email: NormalisedEmail
    password: str = Field(min_length=1, max_length=_PASSWORD_MAX_LENGTH)


class ForgotPasswordRequest(BaseModel):
    """Input of the "request a password reset" usecase."""

    email: NormalisedEmail


class ResetPasswordRequest(BaseModel):
    """Input of the "reset a password" usecase: the token of the emailed
    link and the new password."""

    token: str = Field(min_length=1, max_length=256)
    password: str = Field(
        min_length=settings.password_min_length, max_length=_PASSWORD_MAX_LENGTH
    )


class AuthenticateRequest(BaseModel):
    """Input of the "authenticate a request" usecase: the session token read
    from the cookie, if any."""

    token: str | None = None


class LogoutRequest(BaseModel):
    """Input of the "log out" usecase."""

    user: UserData


class SessionClaims(BaseModel):
    """What a valid session token proves."""

    user_id: UUID
    password_version: int


class SessionData(BaseModel):
    """An opened session. ``token`` goes into the cookie, never into the
    response body."""

    user: UserData
    token: str
    expires_at: datetime


class ResetTokenData(BaseModel):
    """A freshly generated reset token: ``token`` is emailed, only
    ``token_hash`` is stored."""

    token: str
    token_hash: str
