"""T-1 create and T-2 validation."""

import pytest

VALID = {"title": "Task", "description": "Details", "due_date": "2026-12-22"}


def test_fr1_fr3_create_returns_defaults_and_is_listed(client, make):
    todo = make(title="Pay electricity bill")
    assert todo["is_completed"] is False
    assert todo["is_archived"] is False
    assert todo["created_on"] == "2026-12-19"
    assert todo["completed_on"] is None and todo["archived_on"] is None
    assert todo["due_status"] is None
    assert "created_seq" not in todo and "archive_seq" not in todo
    assert client.get("/api/todos").json()["items"] == [todo]


def test_fr1_past_due_date_is_overdue_straight_away(make):
    assert make(due_date="2026-12-01")["due_status"] == "overdue"


def test_fr1_identical_titles_are_separate_todos(client, make):
    assert make()["id"] != make()["id"]
    assert len(client.get("/api/todos").json()["items"]) == 2


def test_fr2_trims_and_normalises_line_breaks(make):
    todo = make(title="  Hi  there  ", description="\r\n one\r\ntwo \n")
    assert todo["title"] == "Hi  there"
    assert todo["description"] == "one\ntwo"


@pytest.mark.parametrize(
    ("change", "field", "message"),
    [
        ({"title": None}, "title", "Title is required."),
        ({"title": "   "}, "title", "Title is required."),
        ({"title": "a" * 121}, "title", "Title must be 120 characters or fewer."),
        ({"description": " \n "}, "description", "Description is required."),
        (
            {"description": "a" * 2001},
            "description",
            "Description must be 2,000 characters or fewer.",
        ),
        ({"due_date": ""}, "due_date", "Due Date is required."),
        ({"due_date": None}, "due_date", "Due Date is required."),
        ({"due_date": "2026-02-30"}, "due_date", "Enter a valid date."),
        ({"due_date": "22/12/2026"}, "due_date", "Enter a valid date."),
        ({"due_date": "2026-12-22T00:00:00"}, "due_date", "Enter a valid date."),
        ({"due_date": 1798000000}, "due_date", "Enter a valid date."),
        ({"is_completed": True}, "is_completed", "This field is not allowed."),
    ],
)
def test_fr2_invalid_input_is_not_saved(client, change, field, message):
    response = client.post("/api/todos", json={**VALID, **change})
    assert response.status_code == 422
    assert response.json() == {
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Please correct the highlighted fields.",
            "fields": {field: message},
        }
    }
    assert client.get("/api/todos").json()["items"] == []


def test_fr2_missing_fields_are_all_reported(client):
    fields = client.post("/api/todos", json={}).json()["error"]["fields"]
    assert fields == {
        "title": "Title is required.",
        "description": "Description is required.",
        "due_date": "Due Date is required.",
    }


def test_fr2_limits_are_inclusive_and_count_code_points(make):
    todo = make(title="\U0001F600" * 120, description="b" * 2000)
    assert len(todo["title"]) == 120


@pytest.mark.parametrize(
    "content",
    ["{not json", "[]", "", '{"title": "\\ud800", "description": "d", "due_date": "2026-12-22"}'],
)
def test_fr2_malformed_bodies_use_the_error_format(client, content):
    response = client.post(
        "/api/todos", content=content, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("header", [None, "", "yesterday", "2026-13-01", "20261219"])
def test_client_date_is_required_on_every_request(client, header):
    del client.headers["X-Client-Date"]
    headers = {} if header is None else {"X-Client-Date": header}
    for response in (
        client.get("/api/todos", headers=headers),
        client.get("/api/archive", headers=headers),
        client.post("/api/todos", json=VALID, headers=headers),
        client.post("/api/todos/nope/restore", headers=headers),
    ):
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_CLIENT_DATE"
