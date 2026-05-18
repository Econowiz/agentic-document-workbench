from fastapi.testclient import TestClient

from app.api.routes import evals
from app.core.database import get_session
from app.core.model_provider import ModelProviderResponseError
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


def test_eval_model_comparison_endpoint_uses_fake_candidate() -> None:
    response = client.get("/api/evals/model-comparison?provider=fake")

    assert response.status_code == 200
    body = response.json()
    assert body["baseline_provider"] == "ted_xml"
    assert body["candidate_provider"] == "fake"
    assert body["status"] == "passed"
    assert {sample["publication_number"] for sample in body["samples"]} == {
        "143002-2026",
        "143577-2026",
        "146139-2026",
    }


def test_legal_retrieval_eval_endpoint() -> None:
    response = client.get("/api/evals/legal/latest")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "passed"
    assert {metric["name"] for metric in body["metrics"]} == {
        "precision_at_3",
        "recall_at_3",
        "citation_grounding_rate",
    }
    assert body["samples"][0]["retrieved_cases"]


def test_eval_model_comparison_endpoint_rejects_unconfigured_gemini(monkeypatch) -> None:
    monkeypatch.setenv("GEMINI_API_SURFACE", "vertex")
    monkeypatch.setenv("GEMINI_PROJECT_ID", "")
    get_settings.cache_clear()

    try:
        response = client.get("/api/evals/model-comparison?provider=gemini")
    finally:
        get_settings.cache_clear()

    assert response.status_code == 409
    assert "Gemini" in response.json()["detail"]


def test_eval_model_comparison_endpoint_maps_provider_response_errors(monkeypatch) -> None:
    async def broken_comparison(provider):
        raise ModelProviderResponseError("GeminiProvider returned malformed JSON.")

    monkeypatch.setattr(evals, "run_model_comparison", broken_comparison)

    response = client.get("/api/evals/model-comparison?provider=fake")

    assert response.status_code == 502
    assert response.json()["detail"] == "GeminiProvider returned malformed JSON."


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
    assert body["workflow_steps"][5] == {"id": "security_scan", "label": "Security Scan", "state": "pending"}
    assert body["extracted_notice"]["validation"]["schema_valid"] is True
    assert body["extracted_notice"]["display"]["estimated_value"] == "CHF 4.8M"
    assert body["extracted_notice"]["display"]["match_score"] == 86
    assert body["extracted_notice"]["display"]["recommended_action"] == "Place bid"
    assert len(body["extracted_notice"]["display"]["lot_reviews"]) == 3
    first_lot_matches = body["extracted_notice"]["display"]["lot_reviews"][0]["supplier_matches"]
    assert first_lot_matches[0]["catalogue_ref"] == "GRID-HTLS-001"
    assert first_lot_matches[0]["supplier_name"] == "Alpine Grid Services AG"
    assert body["trace_url"] is None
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


def test_legal_sample_run_endpoint() -> None:
    install_sqlite_override()

    try:
        response = client.get("/api/runs/legal/sample")
        listed = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["domain"] == "legal"
    assert body["status"] == "completed"
    assert body["current_step"] == "research_packet"
    assert body["document"]["publication_number"] == "BGer 4A_123/2025"
    assert body["document"]["lot_count"] == 3
    assert body["extracted_notice"]["schema_name"] == "legal.decision.v1"
    assert body["extracted_notice"]["court"] == "Swiss Federal Supreme Court"
    assert body["extracted_notice"]["outcome"].startswith("Beschwerde abgewiesen")
    assert body["extracted_notice"]["display"]["regeste"].startswith("Oeffentliche Beschaffung")
    assert body["extracted_notice"]["display"]["formatted_citation"] == (
        "BGer 4A_123/2025, Urteil vom 12.11.2025, E. 3.2"
    )
    assert len(body["extracted_notice"]["citations"]) == 3
    assert len(body["extracted_notice"]["related_precedents"]) == 3
    assert len(body["evidence"]) == 4
    assert body["action_payload"]["schema_name"] == "legal.research_packet.v1"
    assert body["action_payload"]["status"] == "generated"
    assert [event["event_type"] for event in body["audit_events"]] == [
        "run.created",
        "document.parsed",
        "extraction.completed",
        "citations.checked",
        "research_packet.created",
    ]

    assert listed.status_code == 200
    assert listed.json()[0]["domain"] == "legal"


def test_create_legal_run_endpoint_persists_new_fixture_backed_run() -> None:
    install_sqlite_override()

    try:
        created = client.post("/api/runs/legal")
        listed = client.get("/api/runs")
    finally:
        app.dependency_overrides.clear()

    assert created.status_code == 201
    body = created.json()
    assert body["id"] != "66666666-7777-4888-9999-aaaaaaaaaaaa"
    assert body["domain"] == "legal"
    assert body["document"]["publication_number"] == "BGer 4A_123/2025"
    assert all(event["id"].startswith(f"{body['id']}-") for event in body["audit_events"])
    assert listed.status_code == 200
    assert listed.json()[0]["id"] == body["id"]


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
    assert body["workflow_steps"][5] == {"id": "security_scan", "label": "Security Scan", "state": "active"}
    assert body["workflow_steps"][6] == {"id": "action", "label": "Action", "state": "pending"}
    assert body["status"] == "ready_for_action"
    assert {
        lot["submission_deadline_time"]
        for lot in body["extracted_notice"]["lots"]
    } == {"23:00:00 Europe/Zurich confirmed"}
    assert body["evidence"][-1]["label"] == "Human correction"
    assert body["audit_events"][-1]["event_type"] == "human_review.correction_applied"
    assert body["audit_events"][-1]["actor"] == "Demo Operator"
    assert listed.json()[0]["audit_event_count"] == 6


def test_action_prepare_approve_execute_is_ordered_and_idempotent() -> None:
    install_sqlite_override()

    try:
        client.get("/api/runs/sample")
        early_prepare = client.post(f"/api/runs/{SAMPLE_RUN_ID}/action/prepare")
        client.post(
            f"/api/runs/{SAMPLE_RUN_ID}/review/correction",
            json={
                "field": "submission_deadline_time",
                "corrected_value": "23:00:00 Europe/Zurich confirmed",
                "note": "Reviewer resolved conflicting timezone wording.",
            },
        )
        prepared = client.post(f"/api/runs/{SAMPLE_RUN_ID}/action/prepare")
        approved = client.post(f"/api/runs/{SAMPLE_RUN_ID}/action/approve")
        executed = client.post(f"/api/runs/{SAMPLE_RUN_ID}/action/execute")
        replay = client.post(f"/api/runs/{SAMPLE_RUN_ID}/action/execute")
    finally:
        app.dependency_overrides.clear()

    assert early_prepare.status_code == 409
    assert prepared.status_code == 200
    prepared_body = prepared.json()
    assert prepared_body["status"] == "action_prepared"
    assert prepared_body["workflow_steps"][5]["state"] == "complete"
    assert prepared_body["workflow_steps"][6]["state"] == "active"
    assert prepared_body["action_payload"]["status"] == "prepared"
    assert len(prepared_body["action_payload"]["idempotency_key"]) == 64
    assert prepared_body["audit_events"][-2]["event_type"] == "security.scan_passed"
    assert prepared_body["audit_events"][-1]["event_type"] == "action.prepared"

    assert approved.status_code == 200
    assert approved.json()["status"] == "action_approved"
    assert approved.json()["action_payload"]["approval"]["approved_by"] == "Demo Operator"

    assert executed.status_code == 200
    executed_body = executed.json()
    assert executed_body["status"] == "completed"
    assert executed_body["current_step"] == "completed"
    assert executed_body["action_payload"]["status"] == "executed"
    assert executed_body["action_payload"]["execution"]["external_id"] == "MOCK-ERP-11111111"
    assert executed_body["audit_events"][-2]["event_type"] == "tool.authorization_passed"
    assert executed_body["audit_events"][-1]["event_type"] == "action.executed"

    assert replay.status_code == 200
    assert replay.json()["action_payload"] == executed_body["action_payload"]
    assert len(replay.json()["audit_events"]) == len(executed_body["audit_events"])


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
