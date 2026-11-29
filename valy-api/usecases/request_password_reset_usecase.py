"""Request a password reset link by email."""

import logging
from urllib.parse import urlencode

from core.config import settings
from schemas.auth_schema import ForgotPasswordRequest
from services.email_service import EmailService
from services.password_reset_service import PasswordResetService
from services.token_service import TokenService
from services.user_service import UserService

logger = logging.getLogger(__name__)


class RequestPasswordResetUsecase:
    """Email a reset link to an authorized email.

    Also how an authorized email sets its first password: the account is
    created on its first request. Run in the background by the router, so
    the caller gets the same answer, in the same time, whether the email is
    authorized or not.
    """

    def __init__(
        self,
        user_service: UserService,
        token_service: TokenService,
        password_reset_service: PasswordResetService,
        email_service: EmailService,
    ) -> None:
        self.user_service = user_service
        self.token_service = token_service
        self.password_reset_service = password_reset_service
        self.email_service = email_service

    async def execute(self, request: ForgotPasswordRequest) -> None:
        if request.email not in settings.authorized_emails:
            logger.info("Password reset requested for an unauthorized email")
            return

        account = await self.user_service.get_or_create(request.email)
        reset_token = self.token_service.generate_reset_token()
        await self.password_reset_service.create(account.id, reset_token.token_hash)

        query = urlencode({"token": reset_token.token})
        link = f"{settings.frontend_url.rstrip('/')}/reset-password?{query}"
        minutes = settings.password_reset_expire_minutes
        await self.email_service.send(
            to=account.email,
            subject="Valy: set your password",
            body=(
                "Hello,\n\n"
                "Someone asked to set or reset the password of your Valy "
                "account.\n"
                f"Open this link within {minutes} minutes to choose a new one:"
                f"\n\n{link}\n\n"
                "If you did not ask for it, ignore this email: your password "
                "stays unchanged.\n"
            ),
        )
