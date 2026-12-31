"""T-5 transitions, T-6 edit, T-7 archive and restore."""

import pytest

EDIT = {"title": "New", "description": "Changed", "due_date": "2026-12-31"}


def act(client, todo, action):
    return client.post(f"/api/todos/{todo['id']}/{action}")


def test_fr7_fr9_complete_and_incomplete_set_and_clear_the_date(client, make):
    todo = make(due_date="2026-12-01")
    done = act(client, todo, "complete").json()
    assert done["is_completed"] and done["completed_on"] == "2026-12-19"
    reopened = act(client, todo, "incomplete").json()
    assert not reopened["is_completed"] and reopened["completed_on"] is None
    assert reopened["due_status"] == "overdue"


@pytest.mark.parametrize(
    ("setup", "action", "code"),
    [
        ([], "incomplete", "INVALID_TRANSITION"),
        ([], "restore", "INVALID_TRANSITION"),
        (["complete"], "complete", "INVALID_TRANSITION"),
        (["complete"], "restore", "INVALID_TRANSITION"),
        (["archive"], "complete", "TODO_ARCHIVED"),
        (["archive"], "incomplete", "TODO_ARCHIVED"),
        (["archive"], "archive", "TODO_ARCHIVED"),
    ],
)
def test_fr15_rejected_transitions_change_nothing(client, make, setup, action, code):
    todo = make()
    for step in setup:
        assert act(client, todo, step).status_code == 200
    before = client.get(f"/api/todos/{todo['id']}").json()
    response = act(client, todo, action)
    assert response.status_code == 409
    assert response.json()["error"]["code"] == code
    assert client.get(f"/api/todos/{todo['id']}").json() == before


@pytest.mark.parametrize("action", ["complete", "incomplete", "archive", "restore"])
def test_unknown_id_is_404(client, action):
    response = client.post(f"/api/todos/missing/{action}")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "TODO_NOT_FOUND"
    assert client.get("/api/todos/missing").status_code == 404
    assert client.put("/api/todos/missing", json=EDIT).status_code == 404


def test_fr10_edit_updates_and_resorts(client, make):
    first = make(title="first", due_date="2026-12-01")
    make(title="second", due_date="2026-12-25")
    edited = client.put(f"/api/todos/{first['id']}", json=EDIT)
    assert edited.status_code == 200
    assert edited.json()["created_on"] == first["created_on"]
    assert edited.json()["due_status"] is None
    items = client.get("/api/todos").json()["items"]
    assert [t["title"] for t in items] == ["second", "New"]


def test_fr10_edit_validates_and_keeps_the_original(client, make):
    todo = make()
    response = client.put(f"/api/todos/{todo['id']}", json={**EDIT, "title": " "})
    assert response.status_code == 422
    assert client.get(f"/api/todos/{todo['id']}").json() == todo


def test_fr15_archived_cannot_be_edited(client, make):
    todo = make()
    act(client, todo, "archive")
    response = client.put(f"/api/todos/{todo['id']}", json=EDIT)
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "TODO_ARCHIVED"


@pytest.mark.parametrize("completed", [False, True])
def test_fr11_fr16_restore_returns_exact_state_and_position(client, make, completed):
    make(title="before")
    target = make(title="target")
    make(title="after")
    if completed:
        act(client, target, "complete")
    original = client.get("/api/todos").json()["items"]
    archived = act(client, target, "archive").json()
    assert archived["archived_on"] == "2026-12-19"
    assert archived["is_completed"] is completed
    assert len(client.get("/api/todos").json()["items"]) == 2
    restored = act(client, target, "restore").json()
    assert restored["archived_on"] is None
    assert client.get("/api/todos").json()["items"] == original


def test_fr13_archive_lists_most_recently_archived_first(client, make):
    todos = [make(title=str(n)) for n in range(3)]
    for index in (1, 2, 0):
        act(client, todos[index], "archive")
    page = client.get("/api/archive").json()
    assert [t["title"] for t in page["items"]] == ["0", "2", "1"]
    assert page["next_cursor"] is None
