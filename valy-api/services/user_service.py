"""User service.

Reads and writes the ``users`` table.
"""

import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from core.database import db_session
from exceptions.common import NotFoundException
from models.user_model import UserModel
from schemas.user_schema import UserAccountData, UserData

logger = logging.getLogger(__name__)


class UserService:
    """Read and write users."""

    async def get_by_id(self, user_id: UUID) -> UserData:
        """Return the user with this id.

        Raises:
            NotFoundException: no user carries this id.
        """
        account = await self.get_account_by_id(user_id)
        if account is None:
            raise NotFoundException(
                f"User {user_id} not found", {"user_id": str(user_id)}
            )

        logger.info("User retrieved", extra={"user_id": str(user_id)})
        return account.public()

    async def get_account_by_id(self, user_id: UUID) -> UserAccountData | None:
        """Return the account with this id, credentials included, if any."""
        async with db_session() as session:
            user = await session.get(UserModel, user_id)
            return None if user is None else UserAccountData.model_validate(user)

    async def get_account_by_email(self, email: str) -> UserAccountData | None:
        """Return the account with this email, credentials included, if any."""
        async with db_session() as session:
            user = await session.scalar(
                select(UserModel).where(UserModel.email == email)
            )
            return None if user is None else UserAccountData.model_validate(user)

    async def get_or_create(self, email: str) -> UserAccountData:
        """Return the account with this email, creating it without a
        password when it does not exist yet."""
        async with db_session() as session:
            # ON CONFLICT: two simultaneous requests cannot both create it.
            created = await session.scalar(
                insert(UserModel)
                .values(email=email, password_version=0)
                .on_conflict_do_nothing(index_elements=[UserModel.email])
                .returning(UserModel.id)
            )
            await session.commit()
            user = await session.scalar(
                select(UserModel).where(UserModel.email == email)
            )
            account = UserAccountData.model_validate(user)

        if created is not None:
            logger.info("User created", extra={"user_id": str(account.id)})
        return account

    async def set_password(self, user_id: UUID, password_hash: str) -> None:
        """Replace the password of a user, which also invalidates every
        session opened before.

        Raises:
            NotFoundException: no user carries this id.
        """
        async with db_session() as session:
            user = await session.get(UserModel, user_id)
            if user is None:
                raise NotFoundException(
                    f"User {user_id} not found", {"user_id": str(user_id)}
                )
            user.password_hash = password_hash
            user.password_version += 1
            await session.commit()

        logger.info("User password changed", extra={"user_id": str(user_id)})
