"""T-8 paging, T-9 no delete, T-10 concurrency, errors and security."""

import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import pytest

from app.domain import InvalidTransition
from app.repository.base import TodoRepository
from app.repository.memory import InMemoryTodoRepository
from app.service import TodoService

TODAY = date(2026, 12, 19)


def fill_archive(app, count):
    service = app.state.todo_service
    for n in range(count):
        todo = service.create(title=str(n), description="d", due_date=TODAY, today=TODAY)
        service.archive(todo.id, today=TODAY)


def test_fr13_fr16_paging_survives_a_restore_between_pages(app, client):
    fill_archive(app, 7)
    first = client.get("/api/archive?limit=3").json()
    client.post(f"/api/todos/{first['items'][-1]['id']}/restore")
    second = client.get(f"/api/archive?limit=3&cursor={first['next_cursor']}").json()
    third = client.get(f"/api/archive?limit=3&cursor={second['next_cursor']}").json()
    seen = [t["title"] for page in (first, second, third) for t in page["items"]]
    assert seen == ["6", "5", "4", "3", "2", "1", "0"]
    assert third["next_cursor"] is None


def test_fr13_every_one_of_10000_items_is_reachable(app, client):
    fill_archive(app, 10_000)
    seen, cursor = set(), None
    while True:
        params = {"limit": 100, **({"cursor": cursor} if cursor else {})}
        page = client.get("/api/archive", params=params).json()
        seen.update(t["id"] for t in page["items"])
        cursor = page["next_cursor"]
        if cursor is None:
            break
    assert len(seen) == 10_000
    assert len(client.get("/api/archive").json()["items"]) == 50


@pytest.mark.parametrize("query", ["cursor=!!!", "cursor=abc", "cursor=LTE=", "limit=0", "limit=101"])
def test_fr13_invalid_paging_parameters(client, query):
    response = client.get(f"/api/archive?{query}")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_fr17_no_route_accepts_delete(app, client, make):
    todo = make()
    for path in app.openapi()["paths"]:
        assert "delete" not in app.openapi()["paths"][path]
    assert client.delete(f"/api/todos/{todo['id']}").status_code == 405
    assert client.delete("/api/todos").status_code == 405
    for repository in (TodoRepository, InMemoryTodoRepository):
        assert not [name for name in dir(repository) if "delete" in name or "remove" in name]


def test_only_one_of_many_concurrent_transitions_succeeds():
    service = TodoService(InMemoryTodoRepository())
    todo = service.create(title="t", description="d", due_date=TODAY, today=TODAY)

    def complete(_):
        try:
            service.complete(todo.id, today=TODAY)
            return True
        except InvalidTransition:
            return False

    with ThreadPoolExecutor(max_workers=8) as pool:
        assert sum(pool.map(complete, range(200))) == 1


def test_unexpected_errors_are_hidden_and_log_no_user_text(app, client, monkeypatch, caplog):
    def boom(**kwargs):
        raise RuntimeError(kwargs["title"])

    monkeypatch.setattr(app.state.todo_service, "create", boom)
    with caplog.at_level(logging.ERROR):
        response = client.post(
            "/api/todos",
            json={"title": "SECRET-TITLE", "description": "d", "due_date": "2026-12-22"},
            headers={"Origin": "http://localhost:5173"},
        )
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "RuntimeError" in caplog.text
    assert "SECRET-TITLE" not in caplog.text


def test_cors_and_trusted_hosts(client):
    preflight = {
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-client-date",
    }
    good = client.options("/api/todos", headers={**preflight, "Origin": "http://127.0.0.1:5173"})
    assert good.status_code == 200
    bad = client.options("/api/todos", headers={**preflight, "Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in bad.headers
    assert client.get("/api/todos", headers={"Host": "evil.example"}).status_code == 400
