"""Database engine and sessions.

One async engine for the whole application. Services open a session through
:func:`db_session`, which translates any driver or connection failure into a
:class:`DatabaseException`.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from core.config import settings
from exceptions.common import DatabaseException

engine = create_async_engine(settings.database_url, pool_pre_ping=True)

session_factory = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    """Declarative base of every ORM model."""


@asynccontextmanager
async def db_session() -> AsyncIterator[AsyncSession]:
    """Yield a session; commit is left to the caller.

    Raises:
        DatabaseException: the database is unreachable or returned an error.
    """
    try:
        async with session_factory() as session:
            yield session
    except (SQLAlchemyError, OSError) as exc:
        raise DatabaseException(
            "The database is unavailable, please try again later.",
            {"error_type": type(exc).__name__},
        ) from exc
