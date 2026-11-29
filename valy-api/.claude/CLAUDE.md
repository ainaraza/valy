This is an API built with FastAPI, which will expose some endpoints.

# Rules

- Rules of endpoint creation is inside @rules/endpoint-creation.md
- Rules of exceptions are inside @rules/exception.md
- Rules of response formatting are inside @rules/response-formatting.md
- Rules of project structure are inside @rules/project-structure.md
- Rules of the error catalog are inside @rules/error-catalog.md
- Rules of configuration are inside @rules/configuration.md
- Rules of logging are inside @rules/logging.md

# Guides

Follow the Python PIP style guides.

The api.py file will be the entry point. Every route is mounted inside it.

Routers and routes are created contextually, if there is a router that already fits for the context, then use it.

For now, do not add unit tests, and do not test the code with automatic tests. Only insure the code is correct
