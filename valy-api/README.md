# Valy API

FastAPI application. Besides the sample routes, it exposes a RAG
(retrieval augmented generation) feature: upload documents, then ask
questions answered from their content.

## Run it locally

```bash
cp .env.example .env              # then set OPENAI_API_KEY
# Database: a native PostgreSQL on localhost:5432 with pgvector installed,
# and a `valy` role owning a `valy` database (see DATABASE_URL in .env).
# Alternative: `docker compose up -d` (port 5433, then update DATABASE_URL).
uv sync
uv run alembic upgrade head       # create the tables
uv run fastapi dev api.py         # http://localhost:8000/docs
```

## Authentication

Only the emails listed in `AUTHORIZED_EMAILS` can log in; every `/documents`,
`/chat` and `/users` endpoint needs a session. The session is a signed JWT in
an httpOnly cookie (`AUTH_COOKIE_NAME`), valid `SESSION_EXPIRE_MINUTES`.

| Method | Path | |
|---|---|---|
| POST | `/auth/login` | `{email, password}`, sets the cookie |
| POST | `/auth/logout` | clears the cookie |
| GET | `/auth/me` | the logged in user |
| POST | `/auth/forgot-password` | `{email}`, emails a reset link to an authorized email |
| POST | `/auth/reset-password` | `{token, password}`, revokes every existing session |

There is no sign-up: an authorized email sets its **first password** through
"Forgot password" on the front. Set `JWT_SECRET` (required) and the `SMTP_*`
settings in `.env`. Locally, with `SMTP_HOST` empty, the email and its link are
written to the API log instead.

## RAG

### Endpoints (prefix `/api/v1`)

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/documents` | Upload a file (multipart, field `file`). Returns the document as `pending`; processing runs in the background |
| `GET` | `/documents` | List the documents and their status |
| `GET` | `/documents/{id}` | One document (poll it until `ready` or `failed`) |
| `DELETE` | `/documents/{id}` | Delete a document, its chunks and its file |
| `POST` | `/chat` | `{"question": "...", "document_ids": []}` → `{"answer", "sources"}` |

Supported files: PDF (with a text layer), DOCX, PPTX, XLSX, HTML, TXT, MD,
up to `MAX_UPLOAD_SIZE_MB`.

### Pipeline

```
upload ──> StorageService (file on disk)  ──> documents row: pending
              │ background task (ProcessDocumentUsecase)
              ▼
ConversionService (markitdown → Markdown)
ChunkingService   (split on headings, then ~800 tokens, 100 overlap)
EmbeddingService  (OpenAI text-embedding-3-small, 1536 dims)
VectorStoreService(chunks + vectors in PostgreSQL / pgvector, HNSW cosine)
              ▼
documents row: ready (or failed, with a readable error)

question ──> EmbeddingService ──> VectorStoreService.search (top k, min score)
         ──> LlmService (OpenAI, grounded prompt, [n] citations) ──> answer + sources
```

### Moving to AWS

- Database: RDS or Aurora PostgreSQL (pgvector is supported); set `DATABASE_URL`.
- Files: replace `StorageService` by an S3 implementation with the same methods.
- Processing: replace the FastAPI background task by an SQS message consumed
  by a worker (Lambda or ECS) that runs `ProcessDocumentUsecase`.

Changing `OPENAI_EMBEDDING_MODEL` or `EMBEDDING_DIMENSIONS` requires a
migration of `chunks.embedding` and reprocessing every document.
