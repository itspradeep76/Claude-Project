"""Request and response models, and the validation messages."""

import re
from datetime import date

from pydantic import BaseModel, ConfigDict, field_validator
from pydantic_core import PydanticCustomError

from app.domain import Todo
from app.service import Counts, DueStatus, due_status

REQUIRED_MESSAGES = {
    "title": "Title is required.",
    "description": "Description is required.",
    "due_date": "Due Date is required.",
}
INVALID_DATE_MESSAGE = "Enter a valid date."
_DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}", re.ASCII)


def parse_iso_date(value: str) -> date | None:
    """Strict YYYY-MM-DD. Returns None for anything else."""
    if not _DATE_PATTERN.fullmatch(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _error(message: str) -> PydanticCustomError:
    return PydanticCustomError("todo_field", message)


def _clean_text(value: object, field: str, label: str, limit: int) -> str:
    if not isinstance(value, str):
        raise _error(REQUIRED_MESSAGES[field])
    text = value.replace("\r\n", "\n").strip()
    if not text:
        raise _error(REQUIRED_MESSAGES[field])
    if len(text) > limit:  # code points
        raise _error(f"{label} must be {limit:,} characters or fewer.")
    # An unpaired surrogate can't be encoded as UTF-8; once stored it would
    # break every response that includes this to-do.
    if any("\ud800" <= char <= "\udfff" for char in text):
        raise _error(f"{label} contains an invalid character.")
    return text


class TodoInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    description: str
    due_date: date

    @field_validator("title", mode="before")
    @classmethod
    def _title(cls, value: object) -> str:
        return _clean_text(value, "title", "Title", 120)

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value: object) -> str:
        return _clean_text(value, "description", "Description", 2000)

    @field_validator("due_date", mode="before")
    @classmethod
    def _due_date(cls, value: object) -> date:
        if value is None or (isinstance(value, str) and not value.strip()):
            raise _error(REQUIRED_MESSAGES["due_date"])
        parsed = parse_iso_date(value) if isinstance(value, str) else None
        if parsed is None:
            raise _error(INVALID_DATE_MESSAGE)
        return parsed


class TodoOut(BaseModel):
    id: str
    title: str
    description: str
    due_date: date
    is_completed: bool
    is_archived: bool
    created_on: date
    completed_on: date | None
    archived_on: date | None
    due_status: DueStatus

    @classmethod
    def from_todo(cls, todo: Todo, today: date) -> "TodoOut":
        return cls(
            id=todo.id,
            title=todo.title,
            description=todo.description,
            due_date=todo.due_date,
            is_completed=todo.is_completed,
            is_archived=todo.is_archived,
            created_on=todo.created_on,
            completed_on=todo.completed_on,
            archived_on=todo.archived_on,
            due_status=due_status(todo, today),
        )


class TodoListOut(BaseModel):
    items: list[TodoOut]
    counts: Counts


class ArchivePageOut(BaseModel):
    items: list[TodoOut]
    next_cursor: str | None
