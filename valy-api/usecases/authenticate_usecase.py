"""Authenticate a request from its session token."""

from core.config import settings
from exceptions.common import ForbiddenException, UnauthorizedException
from schemas.auth_schema import AuthenticateRequest
from schemas.user_schema import UserData
from services.token_service import TokenService
from services.user_service import UserService


class AuthenticateUsecase:
    """Return the user a session token belongs to, if it may still act."""

    def __init__(self, user_service: UserService, token_service: TokenService) -> None:
        self.user_service = user_service
        self.token_service = token_service

    async def execute(self, request: AuthenticateRequest) -> UserData:
        if not request.token:
            raise UnauthorizedException("Please log in to continue.")

        claims = self.token_service.decode_session_token(request.token)
        account = await self.user_service.get_account_by_id(claims.user_id)
        # A password changed since the token was issued revokes it.
        if account is None or account.password_version != claims.password_version:
            raise UnauthorizedException(
                "Your session has expired, please log in again."
            )

        if account.email not in settings.authorized_emails:
            raise ForbiddenException(
                "This account is not authorized to perform this action."
            )

        return account.public()
