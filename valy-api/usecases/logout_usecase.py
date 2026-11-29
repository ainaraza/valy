"""Log out."""

import logging

from schemas.auth_schema import LogoutRequest

logger = logging.getLogger(__name__)


class LogoutUsecase:
    """Close the session of the current user.

    Sessions are stateless: closing one is clearing its cookie, which the
    router does. Every session of a user is revoked by a password reset.
    """

    async def execute(self, request: LogoutRequest) -> None:
        logger.info("User logged out", extra={"user_id": str(request.user.id)})
