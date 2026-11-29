"""Authentication routes: log in, log out, current user, and the forgotten
password flow. The session travels in an httpOnly cookie."""

from fastapi import APIRouter, BackgroundTasks
from fastapi import Response as HttpResponse

from core.config import settings
from responses.base import Response
from routers.dependencies import CurrentUser
from schemas.auth_schema import (
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    ResetPasswordRequest,
)
from services.email_service import EmailService
from services.password_reset_service import PasswordResetService
from services.password_service import PasswordService
from services.token_service import TokenService
from services.user_service import UserService
from usecases.login_usecase import LoginUsecase
from usecases.logout_usecase import LogoutUsecase
from usecases.request_password_reset_usecase import RequestPasswordResetUsecase
from usecases.reset_password_usecase import ResetPasswordUsecase

router = APIRouter(prefix="/auth", tags=["auth"])

# Same attributes on set and delete, or the browser keeps the old cookie.
_COOKIE_OPTIONS = {
    "key": settings.auth_cookie_name,
    "path": settings.api_prefix,
    "httponly": True,
    "secure": settings.auth_cookie_secure,
    "samesite": "lax",
}


@router.post("/login")
async def login(request: LoginRequest, response: HttpResponse) -> Response:
    usecase = LoginUsecase(UserService(), PasswordService(), TokenService())
    session = await usecase.execute(request)

    response.set_cookie(
        value=session.token,
        max_age=settings.session_expire_minutes * 60,
        **_COOKIE_OPTIONS,
    )
    return Response(
        data={
            "user": session.user.model_dump(mode="json"),
            "expires_at": session.expires_at.isoformat(),
        }
    )


@router.post("/logout")
async def logout(user: CurrentUser, response: HttpResponse) -> Response:
    usecase = LogoutUsecase()
    await usecase.execute(LogoutRequest(user=user))

    response.delete_cookie(**_COOKIE_OPTIONS)
    return Response()


@router.get("/me")
async def get_current_user(user: CurrentUser) -> Response:
    # The authentication usecase, run by the dependency, already returns it.
    return Response(data={"user": user.model_dump(mode="json")})


@router.post("/forgot-password")
async def forgot_password(
    request: ForgotPasswordRequest, background_tasks: BackgroundTasks
) -> Response:
    usecase = RequestPasswordResetUsecase(
        UserService(), TokenService(), PasswordResetService(), EmailService()
    )
    # In the background: the answer, and its timing, do not depend on whether
    # the email is authorized.
    background_tasks.add_task(usecase.execute, request)

    return Response(
        data={
            "message": "If this email is authorized, a link to set a new "
            "password has been sent."
        }
    )


@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest) -> Response:
    usecase = ResetPasswordUsecase(
        UserService(), PasswordService(), TokenService(), PasswordResetService()
    )
    await usecase.execute(request)

    return Response(data={"message": "Your password has been changed."})
