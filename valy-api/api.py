"""Application entry point.

Builds the FastAPI application and mounts every router. Run it with::

    uv run fastapi dev api.py
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import settings
from core.database import engine
from core.handlers import register_exception_handlers
from core.logging import setup_logging
from core.middleware import REQUEST_ID_HEADER, RequestContextMiddleware
from routers import (
    auth_router,
    chat_router,
    document_router,
    health_router,
    user_router,
)

setup_logging()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await engine.dispose()


app = FastAPI(title=settings.app_name, debug=settings.debug, lifespan=lifespan)

app.add_middleware(RequestContextMiddleware)
# Added last so it is the outermost middleware: error responses carry the
# CORS headers too, and the browser can read the envelope.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    # The session cookie is sent by the front with every API call.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[REQUEST_ID_HEADER],
)
register_exception_handlers(app)

app.include_router(health_router.router, prefix=settings.api_prefix)
app.include_router(auth_router.router, prefix=settings.api_prefix)
app.include_router(user_router.router, prefix=settings.api_prefix)
app.include_router(document_router.router, prefix=settings.api_prefix)
app.include_router(chat_router.router, prefix=settings.api_prefix)
