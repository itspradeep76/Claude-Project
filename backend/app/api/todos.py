"""To-do and archive routes. There is deliberately no DELETE route.

Handlers are plain `def` so FastAPI runs them in its thread pool.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import Service, Today, client_date
from app.schemas import ArchivePageOut, TodoInput, TodoListOut, TodoOut
from app.service import Filter

# The header is required on every route, including those that don't use the date.
router = APIRouter(prefix="/api", dependencies=[Depends(client_date)])


@router.get("/todos")
def list_todos(
    service: Service, today: Today, status: Annotated[Filter, Query(alias="filter")] = "all"
) -> TodoListOut:
    todos, counts = service.list_todos(status=status, today=today)
    return TodoListOut(items=[TodoOut.from_todo(t, today) for t in todos], counts=counts)


@router.post("/todos", status_code=201)
def create_todo(body: TodoInput, service: Service, today: Today) -> TodoOut:
    todo = service.create(**body.model_dump(), today=today)
    return TodoOut.from_todo(todo, today)


@router.get("/todos/{todo_id}")
def get_todo(todo_id: str, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.get(todo_id), today)


@router.put("/todos/{todo_id}")
def edit_todo(todo_id: str, body: TodoInput, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.edit(todo_id, **body.model_dump()), today)


@router.post("/todos/{todo_id}/complete")
def complete_todo(todo_id: str, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.complete(todo_id, today=today), today)


@router.post("/todos/{todo_id}/incomplete")
def mark_todo_incomplete(todo_id: str, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.mark_incomplete(todo_id), today)


@router.post("/todos/{todo_id}/archive")
def archive_todo(todo_id: str, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.archive(todo_id, today=today), today)


@router.post("/todos/{todo_id}/restore")
def restore_todo(todo_id: str, service: Service, today: Today) -> TodoOut:
    return TodoOut.from_todo(service.restore(todo_id), today)


@router.get("/archive")
def list_archive(
    service: Service,
    today: Today,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    cursor: str | None = None,
) -> ArchivePageOut:
    todos, next_cursor = service.list_archive(limit=limit, cursor=cursor)
    return ArchivePageOut(
        items=[TodoOut.from_todo(t, today) for t in todos], next_cursor=next_cursor
    )
