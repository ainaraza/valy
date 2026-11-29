"""Password reset service.

Reads and writes the ``password_reset_tokens`` table.
"""

import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import update

from core.config import settings
from core.database import db_session
from exceptions.common import UnauthorizedException
from models.user_model import PasswordResetTokenModel

logger = logging.getLogger(__name__)


class PasswordResetService:
    """Store and consume password reset tokens."""

    async def create(self, user_id: UUID, token_hash: str) -> datetime:
        """Store a reset token for this user, and return its expiry."""
        expires_at = datetime.now(UTC) + timedelta(
            minutes=settings.password_reset_expire_minutes
        )
        async with db_session() as session:
            session.add(
                PasswordResetTokenModel(
                    user_id=user_id, token_hash=token_hash, expires_at=expires_at
                )
            )
            await session.commit()

        logger.info("Password reset token created", extra={"user_id": str(user_id)})
        return expires_at

    async def consume(self, token_hash: str) -> UUID:
        """Mark a valid token as used, together with every other pending
        token of its user, and return the user id.

        Raises:
            UnauthorizedException: the token is unknown, expired or used.
        """
        now = datetime.now(UTC)
        async with db_session() as session:
            # One conditional UPDATE: a token cannot be used twice, even by
            # two simultaneous requests.
            user_id = await session.scalar(
                update(PasswordResetTokenModel)
                .where(
                    PasswordResetTokenModel.token_hash == token_hash,
                    PasswordResetTokenModel.used_at.is_(None),
                    PasswordResetTokenModel.expires_at > now,
                )
                .values(used_at=now)
                .returning(PasswordResetTokenModel.user_id)
            )
            if user_id is None:
                raise UnauthorizedException(
                    "This reset link is invalid or has expired, please ask for a new one."
                )

            await session.execute(
                update(PasswordResetTokenModel)
                .where(
                    PasswordResetTokenModel.user_id == user_id,
                    PasswordResetTokenModel.used_at.is_(None),
                )
                .values(used_at=now)
            )
            await session.commit()

        logger.info("Password reset token used", extra={"user_id": str(user_id)})
        return user_id
