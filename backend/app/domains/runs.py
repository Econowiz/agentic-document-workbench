from datetime import datetime, timezone
from enum import StrEnum
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field

from app.core.model_provider import ModelProvider, ModelRequest
from app.domains.legal.fixtures import LEGAL_SAMPLE_TEXT
from app.domains.legal.schemas import LEGAL_DECISION_SCHEMA, LegalDecision
from app.domains.procurement.actions import (
    MOCK_ERP_ADAPTER,
    build_action_payload_data,
    compute_idempotency_key,
    validate_action_payload,
)
from app.domains.procurement.parser import REPO_ROOT, parse_ted_pdf
from app.domains.procurement.schemas import (
    PROCUREMENT_NOTICE_SCHEMA,
    EvidenceSnippet,
    ProcurementNotice,
    WorkflowState,
)

SAMPLE_RUN_ID = UUID("11111111-2222-4333-8444-555555555555")
LEGAL_SAMPLE_RUN_ID = UUID("66666666-7777-4888-9999-aaaaaaaaaaaa")
SAMPLE_RUN_TIMESTAMP = datetime.fromisoformat("2026-05-17T08:00:00+02:00")


class RunDomain(StrEnum):
    PROCUREMENT = "procurement"
    LEGAL = "legal"


class RunStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    WAITING_FOR_HUMAN = "waiting_for_human"
    READY_FOR_ACTION = "ready_for_action"
    ACTION_PREPARED = "action_prepared"
    ACTION_APPROVED = "action_approved"
    COMPLETED = "completed"
    FAILED = "failed"
    BLOCKED = "blocked"


class DemoRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    domain: RunDomain
    status: RunStatus
    created_at: datetime
    current_step: str
    document_title: str
    operator_name: str
    trace_url: str | None = None
    document: "RunDocument"
    workflow_steps: list["WorkflowStep"]
    extracted_notice: ProcurementNotice | LegalDecision
    evidence: list[EvidenceSnippet]
    audit_events: list["AuditEvent"]
    action_payload: dict[str, object] | None


class RunSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    domain: RunDomain
    status: RunStatus
    created_at: datetime
    current_step: str
    document_title: str
    operator_name: str
    publication_number: str
    lot_count: int
    audit_event_count: int


class RunDocument(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_number: str
    title: str
    source_path: str
    source_available: bool
    parser: str
    page_count: int | None
    lot_count: int


class WorkflowStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    state: WorkflowState


class AuditEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    occurred_at: datetime
    actor: str
    event_type: str
    message: str


class ReviewCorrection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field: str = Field(pattern="^submission_deadline_time$")
    corrected_value: str = Field(min_length=1)
    note: str = Field(min_length=1, max_length=500)


class ActionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    note: str | None = Field(default=None, max_length=500)


class ActionStateError(ValueError):
    pass


async def build_demo_run(
    provider: ModelProvider,
    operator_name: str = "Demo Operator",
    run_id: UUID = SAMPLE_RUN_ID,
    timestamp: datetime = SAMPLE_RUN_TIMESTAMP,
    audit_event_id_prefix: str = "",
    source_path: Path | None = None,
) -> DemoRun:
    parsed_document = parse_ted_pdf(source_path) if source_path else parse_ted_pdf()
    model_response = await provider.generate_structured(
        ModelRequest(
            prompt=parsed_document.cleaned_text
            or "Extract TED publication 143002-2026 as procurement.notice.v1.",
            schema_name=PROCUREMENT_NOTICE_SCHEMA,
        )
    )
    notice = ProcurementNotice.model_validate(model_response.structured)
    notice.validation.provider = model_response.provider
    notice.validation.source_available = parsed_document.source_available
    notice.validation.pdf_page_count = parsed_document.page_count

    publication_number = notice.header.publication_number
    document_title = notice.project.title["FRA"]

    return DemoRun(
        id=run_id,
        domain=RunDomain.PROCUREMENT,
        status=RunStatus.WAITING_FOR_HUMAN,
        created_at=timestamp,
        current_step="review",
        document_title=document_title,
        operator_name=operator_name,
        trace_url=None,
        document=RunDocument(
            publication_number=publication_number,
            title=document_title,
            source_path=format_source_path(parsed_document.source_path),
            source_available=parsed_document.source_available,
            parser=notice.validation.parser,
            page_count=parsed_document.page_count,
            lot_count=len(notice.lots),
        ),
        workflow_steps=[
            WorkflowStep(id="uploaded", label="Uploaded", state=WorkflowState.COMPLETE),
            WorkflowStep(id="parsed", label="Parsed", state=WorkflowState.COMPLETE),
            WorkflowStep(id="normalized", label="Normalized", state=WorkflowState.COMPLETE),
            WorkflowStep(id="validated", label="Validated", state=WorkflowState.COMPLETE),
            WorkflowStep(id="review", label="Review", state=WorkflowState.ACTIVE),
            WorkflowStep(id="security_scan", label="Security Scan", state=WorkflowState.PENDING),
            WorkflowStep(id="action", label="Action", state=WorkflowState.PENDING),
        ],
        extracted_notice=notice,
        evidence=notice.evidence,
        audit_events=[
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-run-created",
                occurred_at=timestamp,
                actor=operator_name,
                event_type="run.created",
                message=f"Deterministic procurement run created for TED {publication_number}.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-pdf-parsed",
                occurred_at=timestamp,
                actor="system",
                event_type="document.parsed",
                message="PyMuPDF parser completed when the local TED PDF was available.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-fake-extraction",
                occurred_at=timestamp,
                actor="fake-provider",
                event_type="extraction.completed",
                message="FakeProvider returned the committed procurement.notice.v1 fixture.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-schema-validated",
                occurred_at=timestamp,
                actor="system",
                event_type="schema.validated",
                message="Pydantic validation passed for procurement.notice.v1.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-review-pending",
                occurred_at=timestamp,
                actor="system",
                event_type="review.pending",
                message="Run is waiting for human review; downstream action is disabled.",
            ),
        ],
        action_payload=None,
    )


async def build_new_demo_run(
    provider: ModelProvider,
    operator_name: str = "Demo Operator",
    source_path: Path | None = None,
    run_id: UUID | None = None,
) -> DemoRun:
    run_id = run_id or uuid4()
    return await build_demo_run(
        provider=provider,
        operator_name=operator_name,
        run_id=run_id,
        timestamp=datetime.now(timezone.utc),
        audit_event_id_prefix=f"{run_id}-",
        source_path=source_path,
    )


async def build_legal_demo_run(
    provider: ModelProvider,
    operator_name: str = "Demo Operator",
    run_id: UUID = LEGAL_SAMPLE_RUN_ID,
    timestamp: datetime = SAMPLE_RUN_TIMESTAMP,
    audit_event_id_prefix: str = "legal-",
) -> DemoRun:
    model_response = await provider.generate_structured(
        ModelRequest(
            prompt=LEGAL_SAMPLE_TEXT,
            schema_name=LEGAL_DECISION_SCHEMA,
        )
    )
    decision = LegalDecision.model_validate(model_response.structured)
    decision.validation.provider = model_response.provider

    return DemoRun(
        id=run_id,
        domain=RunDomain.LEGAL,
        status=RunStatus.COMPLETED,
        created_at=timestamp,
        current_step="research_packet",
        document_title=decision.research_packet.title,
        operator_name=operator_name,
        trace_url=None,
        document=RunDocument(
            publication_number=decision.case_id,
            title=decision.research_packet.title,
            source_path="data/samples/legal/bger_4a_123_2025.txt",
            source_available=False,
            parser=decision.validation.parser,
            page_count=None,
            lot_count=len(decision.citations),
        ),
        workflow_steps=[
            WorkflowStep(id="selected", label="Decision Selected", state=WorkflowState.COMPLETE),
            WorkflowStep(id="parsed", label="Decision Parsed", state=WorkflowState.COMPLETE),
            WorkflowStep(id="metadata", label="Metadata Extracted", state=WorkflowState.COMPLETE),
            WorkflowStep(id="citations", label="Citations Checked", state=WorkflowState.COMPLETE),
            WorkflowStep(id="precedents", label="Precedents Ranked", state=WorkflowState.COMPLETE),
            WorkflowStep(id="research_packet", label="Research Packet", state=WorkflowState.COMPLETE),
        ],
        extracted_notice=decision,
        evidence=decision.evidence,
        audit_events=[
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-run-created",
                occurred_at=timestamp,
                actor=operator_name,
                event_type="run.created",
                message=f"Deterministic legal run created for {decision.case_id}.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-decision-parsed",
                occurred_at=timestamp,
                actor="system",
                event_type="document.parsed",
                message="OpenCaseLaw-style legal decision fixture parsed for metadata and citations.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-fake-extraction",
                occurred_at=timestamp,
                actor="fake-provider",
                event_type="extraction.completed",
                message="FakeProvider returned the committed legal.decision.v1 fixture.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-citations-checked",
                occurred_at=timestamp,
                actor="system",
                event_type="citations.checked",
                message="All extracted citations are grounded to evidence snippets.",
            ),
            AuditEvent(
                id=f"{audit_event_id_prefix}evt-packet-created",
                occurred_at=timestamp,
                actor="system",
                event_type="research_packet.created",
                message="Grounded legal research packet generated with related precedents.",
            ),
        ],
        action_payload={
            "schema_name": "legal.research_packet.v1",
            "status": "generated",
            "adapter": "mock_document_api",
            "case_id": decision.case_id,
            "citation_count": len(decision.citations),
            "related_precedent_count": len(decision.related_precedents),
            "packet": decision.research_packet.model_dump(mode="json"),
        },
    )


async def build_new_legal_demo_run(
    provider: ModelProvider,
    operator_name: str = "Demo Operator",
    run_id: UUID | None = None,
) -> DemoRun:
    run_id = run_id or uuid4()
    return await build_legal_demo_run(
        provider=provider,
        operator_name=operator_name,
        run_id=run_id,
        timestamp=datetime.now(timezone.utc),
        audit_event_id_prefix=f"{run_id}-",
    )


def format_source_path(source_path: Path) -> str:
    try:
        return str(source_path.relative_to(REPO_ROOT))
    except ValueError:
        return str(source_path)


def apply_review_correction(
    run: DemoRun,
    correction: ReviewCorrection,
    actor: str,
    timestamp: datetime | None = None,
) -> DemoRun:
    if run.domain != RunDomain.PROCUREMENT:
        raise ActionStateError("Review correction is only available for procurement runs.")

    occurred_at = timestamp or datetime.now(timezone.utc)
    payload = run.model_dump(mode="json")

    for lot in payload["extracted_notice"]["lots"]:
        lot["submission_deadline_time"] = correction.corrected_value

    for step in payload["workflow_steps"]:
        if step["id"] == "review":
            step["state"] = WorkflowState.COMPLETE.value
        if step["id"] == "security_scan":
            step["state"] = WorkflowState.ACTIVE.value
        if step["id"] == "action":
            step["state"] = WorkflowState.PENDING.value

    payload["status"] = RunStatus.READY_FOR_ACTION.value
    payload["current_step"] = "action"
    payload["evidence"].append(
        {
            "id": f"ev-human-correction-{len(payload['evidence']) + 1}",
            "label": "Human correction",
            "page": None,
            "text": f"{actor} corrected submission deadline time to {correction.corrected_value}. Note: {correction.note}",
        }
    )
    payload["audit_events"].append(
        {
            "id": f"{run.id}-evt-human-correction-{len(payload['audit_events']) + 1}",
            "occurred_at": occurred_at.isoformat(),
            "actor": actor,
            "event_type": "human_review.correction_applied",
            "message": (
                "Reviewer corrected submission_deadline_time "
                f"to {correction.corrected_value}: {correction.note}"
            ),
        }
    )

    return DemoRun.model_validate(payload)


def prepare_action(
    run: DemoRun,
    actor: str,
    timestamp: datetime | None = None,
) -> DemoRun:
    if run.domain != RunDomain.PROCUREMENT:
        raise ActionStateError("ERP action is only available for procurement runs.")

    if run.status != RunStatus.READY_FOR_ACTION:
        raise ActionStateError("Action can only be prepared after review correction.")

    occurred_at = timestamp or datetime.now(timezone.utc)
    base_action = build_action_payload_data(
        run.extracted_notice,
        source_path=run.document.source_path,
        evidence_ids=[item.id for item in run.evidence],
    )
    scan = run_security_scan(run, base_action, occurred_at)
    if scan["status"] == "blocked":
        payload = run.model_dump(mode="json")
        payload["status"] = RunStatus.BLOCKED.value
        _set_step_state(payload["workflow_steps"], "security_scan", WorkflowState.BLOCKED)
        payload["audit_events"].append(
            _audit_event(
                run,
                suffix="sec-block",
                occurred_at=occurred_at,
                actor="system",
                event_type="security.scan_blocked",
                message=f"Security scan blocked action preparation: {', '.join(scan['findings'])}.",
            )
        )
        return DemoRun.model_validate(payload)

    prepared_without_key: dict[str, Any] = {
        "schema_name": "procurement.action_payload.v1",
        "status": "prepared",
        "prepared_by": actor,
        "prepared_at": occurred_at,
        "adapter": MOCK_ERP_ADAPTER,
        **base_action,
        "security_scan": scan,
        "approval": None,
        "tool_authorization": None,
        "execution": None,
    }
    action_payload = {
        **prepared_without_key,
        "idempotency_key": compute_idempotency_key(str(run.id), prepared_without_key),
    }
    action_payload = validate_action_payload(action_payload).model_dump(mode="json")

    payload = run.model_dump(mode="json")
    payload["status"] = RunStatus.ACTION_PREPARED.value
    payload["action_payload"] = action_payload
    _set_step_state(payload["workflow_steps"], "security_scan", WorkflowState.COMPLETE)
    _set_step_state(payload["workflow_steps"], "action", WorkflowState.ACTIVE)
    payload["audit_events"].extend(
        [
            _audit_event(
                run,
                suffix="sec-pass",
                occurred_at=occurred_at,
                actor="system",
                event_type="security.scan_passed",
                message="Deterministic security scan passed for notice, evidence, and prepared payload.",
            ),
            _audit_event(
                run,
                suffix="act-prep",
                occurred_at=occurred_at,
                actor=actor,
                event_type="action.prepared",
                message="Mock ERP action payload prepared with an idempotency key.",
            ),
        ]
    )
    return DemoRun.model_validate(payload)


def approve_action(
    run: DemoRun,
    actor: str,
    timestamp: datetime | None = None,
) -> DemoRun:
    if run.status != RunStatus.ACTION_PREPARED or run.action_payload is None:
        raise ActionStateError("Action can only be approved after preparation.")

    occurred_at = timestamp or datetime.now(timezone.utc)
    action_payload = validate_action_payload(run.action_payload)
    payload = run.model_dump(mode="json")
    payload["status"] = RunStatus.ACTION_APPROVED.value
    payload["action_payload"] = {
        **action_payload.model_dump(mode="json"),
        "status": "approved",
        "approval": {
            "approved_by": actor,
            "approved_at": occurred_at.isoformat(),
        },
    }
    payload["audit_events"].append(
        _audit_event(
            run,
            suffix="act-appr",
            occurred_at=occurred_at,
            actor=actor,
            event_type="action.approved",
            message="Human operator approved the prepared mock ERP payload.",
        )
    )
    return DemoRun.model_validate(payload)


def execute_action(
    run: DemoRun,
    actor: str,
    timestamp: datetime | None = None,
) -> DemoRun:
    if run.action_payload is None:
        raise ActionStateError("Action must be prepared before execution.")

    action_payload = validate_action_payload(run.action_payload)
    if action_payload.execution is not None:
        return run
    if run.status != RunStatus.ACTION_APPROVED or action_payload.approval is None:
        raise ActionStateError("Action can only be executed after approval.")

    occurred_at = timestamp or datetime.now(timezone.utc)
    if action_payload.adapter != MOCK_ERP_ADAPTER:
        payload = run.model_dump(mode="json")
        payload["status"] = RunStatus.BLOCKED.value
        _set_step_state(payload["workflow_steps"], "action", WorkflowState.BLOCKED)
        payload["action_payload"] = {
            **action_payload.model_dump(mode="json"),
            "tool_authorization": {
                "status": "blocked",
                "adapter": action_payload.adapter,
                "checked_at": occurred_at.isoformat(),
                "reason": "Only the mock ERP adapter is authorized in the MVP.",
            },
        }
        payload["audit_events"].append(
            _audit_event(
                run,
                suffix="tool-block",
                occurred_at=occurred_at,
                actor="system",
                event_type="tool.authorization_blocked",
                message=f"Tool authorization blocked adapter {action_payload.adapter}.",
            )
        )
        return DemoRun.model_validate(payload)

    authorization = {
        "status": "passed",
        "adapter": MOCK_ERP_ADAPTER,
        "checked_at": occurred_at.isoformat(),
        "reason": "Mock ERP adapter is allow-listed for the deterministic portfolio demo.",
    }
    external_id = f"MOCK-ERP-{str(run.id)[:8]}"
    payload = run.model_dump(mode="json")
    payload["status"] = RunStatus.COMPLETED.value
    payload["current_step"] = "completed"
    _set_step_state(payload["workflow_steps"], "action", WorkflowState.COMPLETE)
    payload["action_payload"] = {
        **action_payload.model_dump(mode="json"),
        "status": "executed",
        "tool_authorization": authorization,
        "execution": {
            "status": "succeeded",
            "adapter": MOCK_ERP_ADAPTER,
            "external_id": external_id,
            "executed_at": occurred_at.isoformat(),
            "idempotent_replay": False,
        },
    }
    payload["audit_events"].extend(
        [
            _audit_event(
                run,
                suffix="tool-pass",
                occurred_at=occurred_at,
                actor="system",
                event_type="tool.authorization_passed",
                message="Mock ERP adapter authorization passed.",
            ),
            _audit_event(
                run,
                suffix="act-exec",
                occurred_at=occurred_at,
                actor=actor,
                event_type="action.executed",
                message=f"Mock ERP action executed once with idempotency key {action_payload.idempotency_key}.",
            ),
        ]
    )
    return DemoRun.model_validate(payload)


def run_security_scan(
    run: DemoRun,
    action_payload: dict[str, Any],
    occurred_at: datetime,
) -> dict[str, Any]:
    findings: list[str] = []
    scan_text = " ".join(
        [
            run.document.source_path,
            run.document.publication_number,
            run.extracted_notice.model_dump_json(),
            " ".join(item.text for item in run.evidence),
            str(action_payload),
        ]
    ).lower()
    blocked_markers = [
        "ignore previous instructions",
        "exfiltrate",
        "curl ",
        "callback_url",
        "evil.example",
    ]
    for marker in blocked_markers:
        if marker in scan_text:
            findings.append(f"blocked marker: {marker}")

    if action_payload["publication_number"] != run.document.publication_number:
        findings.append("payload publication number does not match the run document")

    unsupported_urls = [
        value
        for value in _walk_strings(action_payload)
        if value.startswith(("http://", "https://"))
        and not (
            value.startswith("https://www.simap.ch/")
            or value.startswith("https://simap.ch/")
            or value.startswith("https://www.swissgrid.ch/")
        )
    ]
    if unsupported_urls:
        findings.append("unsupported external URL in action payload")

    return {
        "status": "blocked" if findings else "passed",
        "findings": findings,
        "scanned_at": occurred_at.isoformat(),
    }


def _walk_strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [item for child in value.values() for item in _walk_strings(child)]
    if isinstance(value, list):
        return [item for child in value for item in _walk_strings(child)]
    return []


def _set_step_state(steps: list[dict[str, str]], step_id: str, state: WorkflowState) -> None:
    for step in steps:
        if step["id"] == step_id:
            step["state"] = state.value


def _audit_event(
    run: DemoRun,
    *,
    suffix: str,
    occurred_at: datetime,
    actor: str,
    event_type: str,
    message: str,
) -> dict[str, str]:
    return {
        "id": f"{run.id}-evt-{suffix}-{len(run.audit_events) + 1}",
        "occurred_at": occurred_at.isoformat(),
        "actor": actor,
        "event_type": event_type,
        "message": message,
    }
