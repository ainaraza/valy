"""Pydantic models of the user context.

``*Request`` models are the input contract of a usecase; the remaining models
describe the data a usecase returns. Input constraints are declared on the
FastAPI parameters in the router so a bad input is answered with the
validation envelope; the request model carries the shape the usecase relies
on. See .claude/rules/endpoint-creation.md.
"""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class GetUserRequest(BaseModel):
    """Input of the "get a user by id" usecase."""

    user_id: UUID


class UserData(BaseModel):
    """A user, as exposed by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    created_at: datetime


class UserAccountData(UserData):
    """A user with its credentials. Internal to the authentication usecases:
    never returned in a response."""

    password_hash: str | None
    password_version: int

    def public(self) -> UserData:
        """Return the user without its credentials."""
        return UserData(id=self.id, email=self.email, created_at=self.created_at)
