"""Report that the application is up."""

from core.config import settings


class GetHealthUsecase:
    """Return the liveness information of the application."""

    async def execute(self) -> dict:
        return {
            "status": "ok",
            "app_name": settings.app_name,
            "environment": settings.environment,
        }
