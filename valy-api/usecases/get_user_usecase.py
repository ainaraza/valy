"""Get a user by id."""

from schemas.user_schema import GetUserRequest, UserData
from services.user_service import UserService


class GetUserUsecase:
    """Return the user carried by the request."""

    def __init__(self, user_service: UserService) -> None:
        self.user_service = user_service

    async def execute(self, request: GetUserRequest) -> UserData:
        return await self.user_service.get_by_id(request.user_id)
