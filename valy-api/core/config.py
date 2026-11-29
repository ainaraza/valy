"""Application settings.

Every configurable value goes through here. See
.claude/rules/configuration.md.
"""

from typing import Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings read from the environment, then from the .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "valy-api"
    environment: str = "local"
    debug: bool = False
    log_level: str = "INFO"
    api_prefix: str = "/api/v1"

    # Origins allowed to call the API from a browser (the Angular front).
    cors_origins: list[str] = ["http://localhost:4200"]

    # PostgreSQL with the pgvector extension.
    database_url: str = "postgresql+asyncpg://valy:valy@localhost:5432/valy"

    # Uploaded files. A local folder for now, S3 once on AWS.
    storage_dir: str = "storage"
    max_upload_size_mb: int = 20

    # OpenAI. The application starts without a key; the services refuse to
    # call OpenAI until one is configured.
    openai_api_key: SecretStr = SecretStr("")
    openai_chat_model: str = "gpt-5-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    # Must match the embedding model and the ``chunks.embedding`` column:
    # changing it needs a migration and a reprocessing of every document.
    embedding_dimensions: int = 1536
    embedding_batch_size: int = 64

    # Chunking, in tokens.
    chunk_size_tokens: int = 800
    chunk_overlap_tokens: int = 100

    # Retrieval.
    retrieval_top_k: int = 20
    retrieval_min_score: float = 0.25
    # "hybrid": vector similarity and keyword matching, fused by rank
    # (Reciprocal Rank Fusion); "vector": vector similarity only.
    retrieval_mode: Literal["hybrid", "vector"] = "hybrid"
    # Hybrid: chunks taken from each ranking (vector, keyword) before fusing.
    retrieval_candidates: int = 50
    # Hybrid: constant of the fusion, 1 / (k + rank); higher flattens it.
    retrieval_rrf_k: int = 60

    # Detailed mode: most chunks drawn on the similarity graph.
    similarity_max_points: int = 500

    # Authentication. Only these emails can log in or reset a password; the
    # list is checked again on every authenticated request, so removing an
    # email revokes its access on the next restart.
    authorized_emails: list[str] = []
    # Signs the session tokens. Required: the application refuses to start
    # without it. Generate one with ``python -c "import secrets;
    # print(secrets.token_urlsafe(64))"``.
    jwt_secret: SecretStr
    jwt_algorithm: str = "HS256"
    session_expire_minutes: int = 60 * 24 * 7
    auth_cookie_name: str = "valy_session"
    # True outside local: the cookie is only sent over HTTPS.
    auth_cookie_secure: bool = False
    password_reset_expire_minutes: int = 30
    password_min_length: int = 8
    # Base url of the front, used to build the link of the reset email.
    frontend_url: str = "http://localhost:4200"

    # SMTP. Without a host, the reset emails are written to the log instead
    # of being sent: local development only.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = "Valy <no-reply@localhost>"
    smtp_starttls: bool = True

    @field_validator("authorized_emails")
    @classmethod
    def _normalise_emails(cls, emails: list[str]) -> list[str]:
        return [email.strip().lower() for email in emails if email.strip()]


settings = Settings()
