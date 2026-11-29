"""Reset a password with the token of an emailed link."""

from core.config import settings
from exceptions.common import ForbiddenException, UnauthorizedException
from schemas.auth_schema import ResetPasswordRequest
from services.password_reset_service import PasswordResetService
from services.password_service import PasswordService
from services.token_service import TokenService
from services.user_service import UserService


class ResetPasswordUsecase:
    """Consume a reset token and set the new password. Every session opened
    before is revoked."""

    def __init__(
        self,
        user_service: UserService,
        password_service: PasswordService,
        token_service: TokenService,
        password_reset_service: PasswordResetService,
    ) -> None:
        self.user_service = user_service
        self.password_service = password_service
        self.token_service = token_service
        self.password_reset_service = password_reset_service

    async def execute(self, request: ResetPasswordRequest) -> None:
        token_hash = self.token_service.hash_reset_token(request.token)
        user_id = await self.password_reset_service.consume(token_hash)

        account = await self.user_service.get_account_by_id(user_id)
        if account is None:
            raise UnauthorizedException(
                "This reset link is invalid or has expired, please ask for a new one."
            )
        if account.email not in settings.authorized_emails:
            raise ForbiddenException(
                "This account is not authorized to perform this action."
            )

        await self.user_service.set_password(
            account.id, self.password_service.hash(request.password)
        )
