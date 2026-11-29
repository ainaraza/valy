"""User routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path

from responses.base import Response
from routers.dependencies import require_user
from schemas.user_schema import GetUserRequest
from services.user_service import UserService
from usecases.get_user_usecase import GetUserUsecase

router = APIRouter(
    prefix="/users", tags=["users"], dependencies=[Depends(require_user)]
)


@router.get("/{user_id}")
async def get_user(user_id: Annotated[UUID, Path()]) -> Response:
    request = GetUserRequest(user_id=user_id)

    usecase = GetUserUsecase(UserService())
    user = await usecase.execute(request)

    return Response(data=user.model_dump(mode="json"))
