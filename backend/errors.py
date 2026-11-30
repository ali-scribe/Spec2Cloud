"""Core errors to HTTP statuses, safe error bodies and exception handlers.

Every error response has the shape {"error": {"kind", "message", "details"}}.
Messages are fixed or come from the core's AuditError, which never contains
raw upstream text. Validation details never echo submitted values, and
unexpected exceptions are logged by type and path only.
"""

import logging

import gemini_service as gs
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("backend")

STATUS_BY_KIND = {
    "input": 422,
    "missing_key": 503,
    "invalid_key": 502,
    "quota": 429,
    "model_unavailable": 503,
    "network": 502,
    "bad_output": 502,
    "api_error": 502,
}
UNKNOWN_KIND_STATUS = 500

VALIDATION_MESSAGE = "The request is not valid."
NOT_FOUND_MESSAGE = "Not found."
METHOD_MESSAGE = "Method not allowed."
INTERNAL_MESSAGE = "Internal server error."


class ApiError(Exception):
    """An API-level error raised by a route (for example the Gemini rate limit)."""

    def __init__(self, status: int, kind: str, message: str, headers: dict | None = None):
        super().__init__(message)
        self.status = status
        self.kind = kind
        self.message = message
        self.headers = headers or {}


def status_for(kind: str) -> int:
    return STATUS_BY_KIND.get(kind, UNKNOWN_KIND_STATUS)


def error_body(kind: str, message: str, details: list | None = None) -> dict:
    return {"error": {"kind": kind, "message": message, "details": details or []}}


def error_response(
    status: int, kind: str, message: str, details: list | None = None, headers: dict | None = None
) -> JSONResponse:
    return JSONResponse(error_body(kind, message, details), status_code=status, headers=headers)


def safe_details(errors: list[dict]) -> list[dict]:
    """Field locations and messages only: drop Pydantic's input and ctx values."""
    return [
        {
            "loc": [p for p in e.get("loc", ()) if isinstance(p, str | int)],
            "msg": str(e.get("msg", "")),
        }
        for e in errors
    ]


async def _audit_error(request: Request, exc: gs.AuditError) -> JSONResponse:
    return error_response(status_for(exc.kind), exc.kind, exc.message)


async def _api_error(request: Request, exc: ApiError) -> JSONResponse:
    return error_response(exc.status, exc.kind, exc.message, headers=exc.headers)


async def _validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    return error_response(422, "validation_error", VALIDATION_MESSAGE, safe_details(exc.errors()))


async def _http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 404:
        return error_response(404, "not_found", NOT_FOUND_MESSAGE)
    if exc.status_code == 405:
        return error_response(405, "method_not_allowed", METHOD_MESSAGE, headers=exc.headers)
    return error_response(exc.status_code, "http_error", "The request could not be processed.")


def register(app: FastAPI) -> None:
    app.add_exception_handler(gs.AuditError, _audit_error)
    app.add_exception_handler(ApiError, _api_error)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.add_exception_handler(StarletteHTTPException, _http_error)


class SafeErrorsMiddleware:
    """Turn any unexpected exception into a fixed 500 body.

    It sits inside the other middleware and catches what the handlers above do
    not, so nothing reaches Starlette's server-error layer, which would log the
    full traceback (including the exception message) and re-raise it.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def tracking_send(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception as exc:  # noqa: BLE001 - fixed response; details are never shown
            logger.error("Unhandled %s on %s", type(exc).__name__, scope.get("path", "?"))
            if not started:
                response = error_response(500, "internal_error", INTERNAL_MESSAGE)
                await response(scope, receive, send)
