"""Health routes."""

from fastapi import APIRouter

from responses.base import Response
from usecases.get_health_usecase import GetHealthUsecase

router = APIRouter(tags=["health"])


@router.get("/health")
async def get_health() -> Response:
    usecase = GetHealthUsecase()
    health = await usecase.execute()

    return Response(data=health)
