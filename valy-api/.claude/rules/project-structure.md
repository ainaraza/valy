# Project structure

```
api.py                  Entry point: application, middleware, handlers, router mounting
core/                   Cross cutting concerns, no business logic
  config.py             Settings
  context.py            Request scoped context variables
  logging.py            Logging setup
  middleware.py         Request context middleware
  status_code.py        StatusCode enum
  handlers.py           Exception handlers
  database.py           Async engine, sessions, declarative Base
exceptions/             AppException and its subclasses
responses/              The response envelope
routers/                FastAPI routes
usecases/               One usecase per route
services/               Access to the outside world: database, external APIs
schemas/                Pydantic models: requests and returned data
models/                 SQLAlchemy ORM models (tables), used by services only
migrations/             Alembic migrations (uv run alembic upgrade head)
```

## Naming

| Folder | File | Class |
|---|---|---|
| `routers/` | `user_router.py` | module level `router = APIRouter()` |
| `usecases/` | `get_user_usecase.py` | `GetUserUsecase` |
| `services/` | `user_service.py` | `UserService` |
| `schemas/` | `user_schema.py` | `GetUserRequest`, `UserData` |
| `models/` | `document_model.py` | `DocumentModel` |
| `exceptions/` | `common.py` | `NotFoundException` |

Routers and schemas are named after their context (`user`), usecases after the
action they perform (`get_user`).

## Layering

`router -> usecase -> service`

- A router never calls a service, and never contains business logic.
- A usecase never imports anything from `routers/`.
- A service never imports a usecase.
- A usecase receives its service through its constructor; the router builds it:
  `usecase = GetUserUsecase(UserService())`.
- Anything reaching the outside world (database, HTTP call, file system) lives
  in a service, so it can be replaced without touching the usecase.
- ORM models never leave a service: a service returns a schema
  (`DocumentData.model_validate(model)`), never a `*Model`.
