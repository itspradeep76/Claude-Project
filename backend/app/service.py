"""Business rules. `today` is always passed in; the system clock is never read."""

import base64
import binascii
from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date
from typing import Literal
from uuid import uuid4

from app.domain import (
    InvalidCursor,
    InvalidTransition,
    Todo,
    TodoArchived,
    TodoNotFound,
)
from app.repository.base import TodoRepository

Filter = Literal["all", "active", "completed"]
DueStatus = Literal["overdue", "due_today"] | None


@dataclass(frozen=True)
class Counts:
    active: int
    completed: int
    overdue: int


def due_status(todo: Todo, today: date) -> DueStatus:
    if todo.is_completed or todo.is_archived:
        return None
    if todo.due_date < today:
        return "overdue"
    if todo.due_date == today:
        return "due_today"
    return None


def _encode_cursor(archive_seq: int) -> str:
    return base64.urlsafe_b64encode(str(archive_seq).encode("ascii")).decode("ascii")


def _decode_cursor(cursor: str) -> int:
    try:
        text = base64.b64decode(cursor, altchars=b"-_", validate=True).decode("ascii")
        if not text.isdigit():
            raise InvalidCursor
        return int(text)
    except (binascii.Error, ValueError) as exc:
        raise InvalidCursor from exc


class TodoService:
    def __init__(self, repository: TodoRepository) -> None:
        self._repository = repository

    def create(self, *, title: str, description: str, due_date: date, today: date) -> Todo:
        return self._repository.add(
            Todo(
                id=str(uuid4()),
                title=title,
                description=description,
                due_date=due_date,
                created_on=today,
            )
        )

    def get(self, todo_id: str) -> Todo:
        todo = self._repository.get(todo_id)
        if todo is None:
            raise TodoNotFound
        return todo

    def list_todos(self, *, status: Filter, today: date) -> tuple[list[Todo], Counts]:
        todos = self._repository.list(archived=False)
        counts = Counts(
            active=sum(not t.is_completed for t in todos),
            completed=sum(t.is_completed for t in todos),
            overdue=sum(due_status(t, today) == "overdue" for t in todos),
        )
        if status != "all":
            todos = [t for t in todos if t.is_completed == (status == "completed")]
        todos.sort(key=lambda t: (t.due_date, t.created_seq))
        return todos, counts

    def list_archive(self, *, limit: int, cursor: str | None) -> tuple[list[Todo], str | None]:
        # The cursor is the last archive_seq seen, so restoring items between
        # pages neither skips nor repeats anything.
        before = None if cursor is None else _decode_cursor(cursor)
        todos = self._repository.list(archived=True)
        if before is not None:
            todos = [t for t in todos if t.archive_seq < before]
        todos.sort(key=lambda t: t.archive_seq, reverse=True)
        page = todos[:limit]
        next_cursor = _encode_cursor(page[-1].archive_seq) if len(todos) > limit else None
        return page, next_cursor

    def edit(self, todo_id: str, *, title: str, description: str, due_date: date) -> Todo:
        def change(todo: Todo) -> Todo:
            if todo.is_archived:
                raise TodoArchived
            return replace(todo, title=title, description=description, due_date=due_date)

        return self._update(todo_id, change)

    def complete(self, todo_id: str, *, today: date) -> Todo:
        def change(todo: Todo) -> Todo:
            if todo.is_archived:
                raise TodoArchived
            if todo.is_completed:
                raise InvalidTransition
            return replace(todo, is_completed=True, completed_on=today)

        return self._update(todo_id, change)

    def mark_incomplete(self, todo_id: str) -> Todo:
        def change(todo: Todo) -> Todo:
            if todo.is_archived:
                raise TodoArchived
            if not todo.is_completed:
                raise InvalidTransition
            return replace(todo, is_completed=False, completed_on=None)

        return self._update(todo_id, change)

    def archive(self, todo_id: str, *, today: date) -> Todo:
        # Fetched first: `change` runs under the repository lock.
        archive_seq = self._repository.next_archive_seq()

        def change(todo: Todo) -> Todo:
            if todo.is_archived:
                raise TodoArchived
            return replace(todo, is_archived=True, archived_on=today, archive_seq=archive_seq)

        return self._update(todo_id, change)

    def restore(self, todo_id: str) -> Todo:
        def change(todo: Todo) -> Todo:
            if not todo.is_archived:
                raise InvalidTransition
            return replace(todo, is_archived=False, archived_on=None, archive_seq=None)

        return self._update(todo_id, change)

    def _update(self, todo_id: str, change: Callable[[Todo], Todo]) -> Todo:
        todo = self._repository.update(todo_id, change)
        if todo is None:
            raise TodoNotFound
        return todo
