import pytest
from fastapi.testclient import TestClient

from app.main import create_app

TODAY = "2026-12-19"


@pytest.fixture
def app():
    return create_app()


@pytest.fixture
def client(app):
    return TestClient(app, base_url="http://localhost", headers={"X-Client-Date": TODAY})


@pytest.fixture
def make(client):
    def _make(title="Task", description="Details", due_date="2026-12-22"):
        response = client.post(
            "/api/todos",
            json={"title": title, "description": description, "due_date": due_date},
        )
        assert response.status_code == 201, response.text
        return response.json()

    return _make
