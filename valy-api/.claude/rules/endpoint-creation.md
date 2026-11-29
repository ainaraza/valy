For endpoint creation

- Always start with router files created in routers folder (example: routers/user_router.py)
- The router will contain the FastAPI routes
- Logic inside the route should limit to:
  - Get input
  - Validate input (with FastAPI validator or custom validator if necessary)
  - Call usecase (defined in usecases/get_user_usecase.py for example)
  - Return response
- A custom usecase should be created for every router
- Response should always follow the response format
- Every input should be a Request class with its own Pydantic model
