"""Log in with an email and a password."""

import logging

from core.config import settings
from exceptions.common import UnauthorizedException
from schemas.auth_schema import LoginRequest, SessionData
from services.password_service import PasswordService
from services.token_service import TokenService
from services.user_service import UserService

logger = logging.getLogger(__name__)

# The same answer whatever went wrong: it must not tell whether an email is
# authorized, has an account, or has a password yet.
_INVALID_CREDENTIALS = "Invalid email or password."


class LoginUsecase:
    """Check the credentials of an authorized email and open a session."""

    def __init__(
        self,
        user_service: UserService,
        password_service: PasswordService,
        token_service: TokenService,
    ) -> None:
        self.user_service = user_service
        self.password_service = password_service
        self.token_service = token_service

    async def execute(self, request: LoginRequest) -> SessionData:
        account = None
        if request.email in settings.authorized_emails:
            account = await self.user_service.get_account_by_email(request.email)

        # Verified even without an account, so the response time does not
        # tell either: a missing hash costs a dummy verification.
        password_hash = account.password_hash if account is not None else None
        if not self.password_service.verify(request.password, password_hash):
            raise UnauthorizedException(_INVALID_CREDENTIALS)

        token, expires_at = self.token_service.create_session_token(account)
        logger.info("User logged in", extra={"user_id": str(account.id)})
        return SessionData(user=account.public(), token=token, expires_at=expires_at)
