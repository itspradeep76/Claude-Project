"""T-3 list, sorting, counts and T-4 due status."""


def titles(client, query=""):
    return [t["title"] for t in client.get(f"/api/todos{query}").json()["items"]]


def test_fr5_sorted_by_due_date_then_creation_order(client, make):
    make(title="late", due_date="2026-12-30")
    make(title="same-first", due_date="2026-12-22")
    make(title="early", due_date="2026-12-20")
    make(title="same-second", due_date="2026-12-22")
    assert titles(client) == ["early", "same-first", "same-second", "late"]


def test_fr18_fr19_filters_and_counts(client, make):
    make(title="overdue", due_date="2026-12-18")
    for n in range(3):
        make(title=f"active-{n}")
    for n in range(2):
        done = make(title=f"done-{n}", due_date="2026-12-01")
        client.post(f"/api/todos/{done['id']}/complete")
    expected = {"active": 4, "completed": 2, "overdue": 1}
    for name in ("all", "active", "completed"):
        assert client.get(f"/api/todos?filter={name}").json()["counts"] == expected
    assert titles(client, "?filter=active") == ["overdue", "active-0", "active-1", "active-2"]
    assert titles(client, "?filter=completed") == ["done-0", "done-1"]
    assert len(titles(client)) == 6


def test_fr18_unknown_filter_is_rejected(client):
    response = client.get("/api/todos?filter=nope")
    assert response.status_code == 422
    assert "fields" not in response.json()["error"]


def test_fr6_due_status_follows_the_client_date(client, make):
    for title, due in [("y", "2026-12-18"), ("t", "2026-12-19"), ("m", "2026-12-20")]:
        make(title=title, due_date=due)

    def statuses(today):
        response = client.get("/api/todos", headers={"X-Client-Date": today})
        return [t["due_status"] for t in response.json()["items"]]

    assert statuses("2026-12-19") == ["overdue", "due_today", None]
    assert statuses("2026-12-20") == ["overdue", "overdue", "due_today"]


def test_fr6_completed_and_archived_are_never_flagged(client, make):
    done = make(due_date="2026-12-01")
    archived = make(due_date="2026-12-01")
    completed = client.post(f"/api/todos/{done['id']}/complete").json()
    assert completed["due_status"] is None
    assert client.post(f"/api/todos/{archived['id']}/archive").json()["due_status"] is None
