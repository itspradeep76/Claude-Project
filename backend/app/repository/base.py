"""Storage interface. There is deliberately no delete method."""

from __future__ import annotations

from collections.abc import Callable
from typing import Protocol

from app.domain import Todo


class TodoRepository(Protocol):
    def add(self, todo: Todo) -> Todo:
        """Store a new to-do, assigning created_seq."""
        ...

    def get(self, todo_id: str) -> Todo | None: ...

    def list(self, *, archived: bool) -> list[Todo]: ...

    def update(self, todo_id: str, change: Callable[[Todo], Todo]) -> Todo | None:
        """Apply `change` atomically. `change` must not call the repository."""
        ...

    def next_archive_seq(self) -> int: ...
