"""Email service, over SMTP.

Without ``SMTP_HOST``, and only in the ``local`` environment, the email is
written to the log instead of being sent, so the reset flow can be used
without a mail server.
"""

import logging
from email.message import EmailMessage

import aiosmtplib

from core.config import settings
from exceptions.common import ExternalServiceException

logger = logging.getLogger(__name__)


class EmailService:
    """Send emails."""

    async def send(self, to: str, subject: str, body: str) -> None:
        """Send a plain text email.

        Raises:
            ExternalServiceException: SMTP is not configured outside local, or
                the server refused or could not be reached.
        """
        if not settings.smtp_host:
            if settings.environment != "local":
                raise ExternalServiceException(
                    "Emails cannot be sent at the moment.",
                    {"reason": "SMTP_HOST is not configured"},
                )
            # Development only: the body carries the reset link, which is
            # why this never happens outside the local environment.
            logger.warning(
                "SMTP not configured, email not sent",
                extra={"email_subject": subject, "email_body": body},
            )
            return

        message = EmailMessage()
        message["From"] = settings.smtp_from
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)

        try:
            await aiosmtplib.send(
                message,
                hostname=settings.smtp_host,
                port=settings.smtp_port,
                username=settings.smtp_user or None,
                password=settings.smtp_password.get_secret_value() or None,
                start_tls=settings.smtp_starttls,
            )
        except (aiosmtplib.SMTPException, OSError) as exc:
            raise ExternalServiceException(
                "Emails cannot be sent at the moment.",
                {"error_type": type(exc).__name__},
            ) from exc

        logger.info("Email sent", extra={"email_subject": subject})
