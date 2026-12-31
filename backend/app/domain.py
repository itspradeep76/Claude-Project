"""The Todo entity and domain errors."""

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Todo:
    id: str
    title: str
    description: str
    due_date: date
    created_on: date
    is_completed: bool = False
    is_archived: bool = False
    created_seq: int = 0  # assigned by the repository
    completed_on: date | None = None
    archived_on: date | None = None
    archive_seq: int | None = None


class DomainError(Exception):
    status_code = 400
    code = "ERROR"
    message = "The request could not be processed."

    def __init__(self) -> None:
        super().__init__(self.message)


class InvalidClientDate(DomainError):
    status_code = 400
    code = "INVALID_CLIENT_DATE"
    message = "The X-Client-Date header must be a date in YYYY-MM-DD form."


class TodoNotFound(DomainError):
    status_code = 404
    code = "TODO_NOT_FOUND"
    message = "This to-do can't be found."


class TodoArchived(DomainError):
    status_code = 409
    code = "TODO_ARCHIVED"
    message = "This to-do is archived. Restore it first."


class InvalidTransition(DomainError):
    status_code = 409
    code = "INVALID_TRANSITION"
    message = "This action isn't allowed for this to-do."


class InvalidCursor(DomainError):
    status_code = 422
    code = "VALIDATION_ERROR"
    message = "The cursor is not valid."
