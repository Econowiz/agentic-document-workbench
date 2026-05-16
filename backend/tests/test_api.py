from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_provider"] == "fake"


def test_sample_run_endpoint() -> None:
    response = client.get("/api/runs/sample")

    assert response.status_code == 200
    body = response.json()
    assert body["domain"] == "procurement"
    assert body["status"] == "pending"
    assert body["current_step"] == "ready"

