"""App factory, middleware and error handlers."""

import logging
import traceback

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from app.api.todos import router
from app.domain import DomainError
from app.repository.memory import InMemoryTodoRepository
from app.schemas import INVALID_DATE_MESSAGE, REQUIRED_MESSAGES
from app.service import TodoService

logger = logging.getLogger("app")

ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]


def _error_response(
    status_code: int, code: str, message: str, fields: dict[str, str] | None = None
) -> JSONResponse:
    error: dict[str, object] = {"code": code, "message": message}
    if fields:
        error["fields"] = fields
    return JSONResponse({"error": error}, status_code=status_code)


def _domain_error(request: Request, exc: DomainError) -> JSONResponse:
    return _error_response(exc.status_code, exc.code, exc.message)


def _field_message(field: str, error: dict) -> str:
    if error["type"] == "todo_field":
        return error["msg"]
    if error["type"] == "extra_forbidden":
        return "This field is not allowed."
    if error["type"] == "missing" and field in REQUIRED_MESSAGES:
        return REQUIRED_MESSAGES[field]
    if field == "due_date":
        return INVALID_DATE_MESSAGE
    return "This value is not valid."


def _validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for error in exc.errors():
        location = error["loc"]
        # Invalid JSON reports a character position (an int), not a field name.
        if len(location) > 1 and location[0] == "body" and isinstance(location[1], str):
            fields.setdefault(location[1], _field_message(location[1], error))
    message = "Please correct the highlighted fields." if fields else "The request is not valid."
    return _error_response(422, "VALIDATION_ERROR", message, fields)


def create_app() -> FastAPI:
    app = FastAPI(title="To-Do API")
    app.state.todo_service = TodoService(InMemoryTodoRepository())

    app.include_router(router)
    app.add_exception_handler(DomainError, _domain_error)
    app.add_exception_handler(RequestValidationError, _validation_error)

    @app.middleware("http")
    async def internal_errors(request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            # The exception message is left out: it could contain user text.
            logger.error(
                "Unhandled %s on %s %s\n%s",
                type(exc).__name__,
                request.method,
                request.url.path,
                "".join(traceback.format_tb(exc.__traceback__)),
            )
            return _error_response(
                500, "INTERNAL_ERROR", "Something went wrong. Please try again."
            )

    # The last middleware added is the outermost.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Content-Type", "X-Client-Date"],
    )
    return app


app = create_app()
