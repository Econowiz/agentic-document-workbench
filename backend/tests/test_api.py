from fastapi.testclient import TestClient

from app.core.database import get_session
from app.main import app
from tests.db_helpers import build_sqlite_sessionmaker, session_override


client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_provider"] == "fake"


def test_sample_run_endpoint() -> None:
    session_factory = build_sqlite_sessionmaker()

    def override_session():
        yield from session_override(session_factory)

    app.dependency_overrides[get_session] = override_session

    response = client.get("/api/runs/sample")

    app.dependency_overrides.clear()
    assert response.status_code == 200
    body = response.json()
    assert body["domain"] == "procurement"
    assert body["status"] == "waiting_for_human"
    assert body["current_step"] == "review"
    assert body["document"]["publication_number"] == "143002-2026"
    assert body["document"]["lot_count"] == 3
    assert body["extracted_notice"]["validation"]["schema_valid"] is True
    assert [lot["id"] for lot in body["extracted_notice"]["lots"]] == [
        "LOT-0001",
        "LOT-0002",
        "LOT-0003",
    ]
    assert len(body["evidence"]) == 3
    assert len(body["audit_events"]) == 5
    assert body["action_payload"] is None


def test_sample_run_endpoint_persists_stable_run() -> None:
    session_factory = build_sqlite_sessionmaker()

    def override_session():
        yield from session_override(session_factory)

    app.dependency_overrides[get_session] = override_session

    first = client.get("/api/runs/sample")
    second = client.get("/api/runs/sample")

    app.dependency_overrides.clear()
    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["id"] == second.json()["id"]
    assert [event["id"] for event in second.json()["audit_events"]] == [
        "evt-run-created",
        "evt-pdf-parsed",
        "evt-fake-extraction",
        "evt-schema-validated",
        "evt-review-pending",
    ]
