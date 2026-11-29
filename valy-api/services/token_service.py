"""Session tokens (signed JWT) and password reset tokens."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt

from core.config import settings
from exceptions.common import UnauthorizedException
from schemas.auth_schema import ResetTokenData, SessionClaims
from schemas.user_schema import UserAccountData

_SESSION_EXPIRED_MESSAGE = "Your session has expired, please log in again."


class TokenService:
    """Create and check tokens."""

    def create_session_token(self, account: UserAccountData) -> tuple[str, datetime]:
        """Return a signed session token for this account, and its expiry."""
        now = datetime.now(UTC)
        expires_at = now + timedelta(minutes=settings.session_expire_minutes)
        claims = {
            "sub": str(account.id),
            "pwv": account.password_version,
            "iat": now,
            "exp": expires_at,
        }
        token = jwt.encode(
            claims,
            settings.jwt_secret.get_secret_value(),
            algorithm=settings.jwt_algorithm,
        )
        return token, expires_at

    def decode_session_token(self, token: str) -> SessionClaims:
        """Return what a session token proves.

        Raises:
            UnauthorizedException: the token is expired, tampered or malformed.
        """
        try:
            claims = jwt.decode(
                token,
                settings.jwt_secret.get_secret_value(),
                algorithms=[settings.jwt_algorithm],
                options={"require": ["sub", "pwv", "exp"]},
            )
            return SessionClaims(
                user_id=UUID(claims["sub"]), password_version=int(claims["pwv"])
            )
        except jwt.ExpiredSignatureError as exc:
            raise UnauthorizedException(_SESSION_EXPIRED_MESSAGE) from exc
        except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
            raise UnauthorizedException(_SESSION_EXPIRED_MESSAGE) from exc

    def generate_reset_token(self) -> ResetTokenData:
        """Return a new random reset token and the hash to store."""
        token = secrets.token_urlsafe(32)
        return ResetTokenData(token=token, token_hash=self.hash_reset_token(token))

    def hash_reset_token(self, token: str) -> str:
        """Return the hash a reset token is stored and looked up under."""
        return hashlib.sha256(token.encode()).hexdigest()
