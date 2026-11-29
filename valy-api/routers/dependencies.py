"""Route dependencies shared by several routers."""

from typing import Annotated

from fastapi import Depends, Request

from core.config import settings
from schemas.auth_schema import AuthenticateRequest
from schemas.user_schema import UserData
from services.token_service import TokenService
from services.user_service import UserService
from usecases.authenticate_usecase import AuthenticateUsecase


async def require_user(request: Request) -> UserData:
    """Return the logged in user, or answer 401 / 403.

    Put on a whole router with ``APIRouter(dependencies=[Depends(require_user)])``,
    or taken as a parameter with :data:`CurrentUser` when the route needs it.
    """
    auth_request = AuthenticateRequest(
        token=request.cookies.get(settings.auth_cookie_name)
    )

    usecase = AuthenticateUsecase(UserService(), TokenService())
    return await usecase.execute(auth_request)


CurrentUser = Annotated[UserData, Depends(require_user)]
