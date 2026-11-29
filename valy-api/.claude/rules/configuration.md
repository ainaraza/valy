# Configuration

- Every configurable value is a field of `Settings` in `core/config.py`, and is
  read through the `settings` instance exported by that module.
- Values come from the environment, then from `.env`. `.env` is never
  committed; `.env.example` is, and lists every key with a safe default.
- Never hardcode a url, a credential, a token or an environment name in a
  router, a usecase or a service. Never read `os.environ` outside
  `core/config.py`.
- Adding a setting means: a field on `Settings` (typed, with a default when the
  application can run without it) and a line in `.env.example`.
- A missing required setting is a startup failure, not a runtime one: let
  pydantic-settings raise. Inside a service, a configuration that turns out to
  be unusable is raised as an `AppException`, for example
  `DatabaseException("No database credentials found")`.
- Secrets are never logged and never returned in a response.
