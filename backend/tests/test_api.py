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
