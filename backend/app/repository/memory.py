"""In-memory store. All data is lost when the process stops."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from itertools import count
from threading import Lock

from app.domain import Todo


class InMemoryTodoRepository:
    def __init__(self) -> None:
        self._todos: dict[str, Todo] = {}
        self._lock = Lock()
        self._created_seq = count(1)
        self._archive_seq = count(1)

    def add(self, todo: Todo) -> Todo:
        with self._lock:
            stored = replace(todo, created_seq=next(self._created_seq))
            self._todos[stored.id] = stored
            return stored

    def get(self, todo_id: str) -> Todo | None:
        with self._lock:
            return self._todos.get(todo_id)

    def list(self, *, archived: bool) -> list[Todo]:
        with self._lock:
            return [t for t in self._todos.values() if t.is_archived == archived]

    def update(self, todo_id: str, change: Callable[[Todo], Todo]) -> Todo | None:
        with self._lock:
            current = self._todos.get(todo_id)
            if current is None:
                return None
            updated = change(current)  # if this raises, nothing is written
            self._todos[todo_id] = updated
            return updated

    def next_archive_seq(self) -> int:
        with self._lock:
            return next(self._archive_seq)
