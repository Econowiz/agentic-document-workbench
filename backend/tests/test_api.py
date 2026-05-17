from fastapi.testclient import TestClient

from app.core.database import get_session
from app.core.settings import get_settings
from app.domains.procurement.parser import load_pymupdf
from app.main import app
from tests.db_helpers import build_sqlite_sessionmaker, session_override


client = TestClient(app)
SAMPLE_RUN_ID = "11111111-2222-4333-8444-555555555555"


def install_sqlite_override():
    session_factory = build_sqlite_sessionmaker()

    def override_session():
        yield from session_override(session_factory)

    app.dependency_overrides[get_session] = override_session
    return session_factory


def test_health_endpoint() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_provider"] == "fake"


def test_sample_run_endpoint() -> None:
    install_sqlite_override()

    try:
        response = client.get("/api/runs/sample")
    finally:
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
    install_sqlite_override()

    try:
        first = client.get("/api/runs/sample")
        second = client.get("/api/runs/sample")
    finally:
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


def test_run_list_endpoint_returns_persisted_summary() -> None:
    install_sqlite_override()

    try:
        seed = client.get("/api/runs/sample")
        response = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()

    assert seed.status_code == 200
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["id"] == SAMPLE_RUN_ID
    assert body[0]["status"] == "waiting_for_human"
    assert body[0]["current_step"] == "review"
    assert body[0]["publication_number"] == "143002-2026"
    assert body[0]["lot_count"] == 3
    assert body[0]["audit_event_count"] == 5


def test_create_run_endpoint_persists_new_fixture_backed_run() -> None:
    install_sqlite_override()

    try:
        sample = client.get("/api/runs/sample")
        created = client.post("/api/runs")
        listed = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()

    assert sample.status_code == 200
    assert created.status_code == 201
    created_body = created.json()
    assert created_body["id"] != SAMPLE_RUN_ID
    assert created_body["status"] == "waiting_for_human"
    assert created_body["document"]["publication_number"] == "143002-2026"
    assert created_body["document"]["lot_count"] == 3
    assert len(created_body["audit_events"]) == 5
    assert all(event["id"].startswith(f"{created_body['id']}-") for event in created_body["audit_events"])

    listed_body = listed.json()
    assert listed.status_code == 200
    assert len(listed_body) == 2
    assert {item["id"] for item in listed_body} == {SAMPLE_RUN_ID, created_body["id"]}


def test_upload_run_endpoint_stores_pdf_and_persists_run(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path))
    get_settings.cache_clear()
    install_sqlite_override()

    try:
        response = client.post(
            "/api/runs/upload",
            files={"file": ("143002-2026.pdf", build_pdf_bytes(), "application/pdf")},
        )
        listed = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()

    assert response.status_code == 201
    body = response.json()
    stored_path = tmp_path / f"{body['id']}.pdf"
    assert stored_path.exists()
    assert body["id"] != SAMPLE_RUN_ID
    assert body["document"]["source_path"] == str(stored_path)
    assert body["document"]["source_available"] is True
    assert body["document"]["page_count"] == 1
    assert body["document"]["publication_number"] == "143002-2026"
    assert len(body["audit_events"]) == 5

    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [body["id"]]


def test_upload_run_endpoint_rejects_non_pdf(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path))
    get_settings.cache_clear()
    install_sqlite_override()

    try:
        response = client.post(
            "/api/runs/upload",
            files={"file": ("not-a-pdf.txt", b"hello", "text/plain")},
        )
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()

    assert response.status_code == 415
    assert response.json()["detail"] == "Only PDF uploads are supported."


def test_review_correction_updates_notice_and_audit_trail() -> None:
    install_sqlite_override()

    try:
        client.get("/api/runs/sample")
        response = client.post(
            f"/api/runs/{SAMPLE_RUN_ID}/review/correction",
            json={
                "field": "submission_deadline_time",
                "corrected_value": "23:00:00 Europe/Zurich confirmed",
                "note": "Reviewer resolved conflicting timezone wording.",
            },
        )
        listed = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["current_step"] == "action"
    assert body["workflow_steps"][4] == {"id": "review", "label": "Review", "state": "complete"}
    assert body["workflow_steps"][5] == {"id": "action", "label": "Action", "state": "active"}
    assert {
        lot["submission_deadline_time"]
        for lot in body["extracted_notice"]["lots"]
    } == {"23:00:00 Europe/Zurich confirmed"}
    assert body["evidence"][-1]["label"] == "Human correction"
    assert body["audit_events"][-1]["event_type"] == "human_review.correction_applied"
    assert body["audit_events"][-1]["actor"] == "Demo Operator"
    assert listed.json()[0]["audit_event_count"] == 6


def test_run_detail_endpoint_returns_persisted_run() -> None:
    install_sqlite_override()

    try:
        client.get("/api/runs/sample")
        response = client.get(f"/api/runs/{SAMPLE_RUN_ID}")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == SAMPLE_RUN_ID
    assert body["document"]["publication_number"] == "143002-2026"
    assert [event["event_type"] for event in body["audit_events"]] == [
        "run.created",
        "document.parsed",
        "extraction.completed",
        "schema.validated",
        "review.pending",
    ]


def test_run_detail_endpoint_returns_404_for_missing_run() -> None:
    install_sqlite_override()

    try:
        response = client.get("/api/runs/22222222-2222-4222-8222-222222222222")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404
    assert response.json()["detail"] == "Run not found"


def build_pdf_bytes() -> bytes:
    pymupdf = load_pymupdf()
    assert pymupdf is not None
    document = pymupdf.open()
    try:
        page = document.new_page()
        page.insert_text((72, 72), "Swissgrid AG - Engineering & Construction LOT-0001")
        return document.tobytes()
    finally:
        document.close()
