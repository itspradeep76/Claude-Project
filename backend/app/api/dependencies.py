"""Client date and service wiring."""

from datetime import date
from typing import Annotated

from fastapi import Depends, Header, Request

from app.domain import InvalidClientDate
from app.schemas import parse_iso_date
from app.service import TodoService


def client_date(
    x_client_date: Annotated[
        str | None, Header(description="The browser's local date, YYYY-MM-DD (required)")
    ] = None,
) -> date:
    parsed = parse_iso_date(x_client_date) if x_client_date else None
    if parsed is None:
        raise InvalidClientDate
    return parsed


def get_service(request: Request) -> TodoService:
    return request.app.state.todo_service


Today = Annotated[date, Depends(client_date)]
Service = Annotated[TodoService, Depends(get_service)]
