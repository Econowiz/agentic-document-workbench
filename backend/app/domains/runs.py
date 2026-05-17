from datetime import datetime, timezone
from enum import StrEnum
from pathlib import Path
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field

from app.core.model_provider import ModelProvider, ModelRequest
from app.domains.procurement.parser import REPO_ROOT, parse_ted_pdf
from app.domains.procurement.schemas import (
    PROCUREMENT_NOTICE_SCHEMA,
    EvidenceSnippet,
    ProcurementNotice,
    WorkflowState,
)

SAMPLE_RUN_ID = UUID("11111111-2222-4333-8444-555555555555")
SAMPLE_RUN_TIMESTAMP = datetime.fromisoformat("2026-05-17T08:00:00+02:00")


class RunDomain(StrEnum):
    PROCUREMENT = "procurement"
    LEGAL = "legal"


class RunStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    WAITING_FOR_HUMAN = "waiting_for_human"
    COMPLETED = "completed"
    FAILED = "failed"


class DemoRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    domain: RunDomain
    status: RunStatus
    created_at: datetime
    current_step: str
    document_title: str
    operator_name: str
    document: "RunDocument"
    workflow_steps: list["WorkflowStep"]
    extracted_notice: ProcurementNotice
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
    occurred_at = timestamp or datetime.now(timezone.utc)
    payload = run.model_dump(mode="json")

    for lot in payload["extracted_notice"]["lots"]:
        lot["submission_deadline_time"] = correction.corrected_value

    for step in payload["workflow_steps"]:
        if step["id"] == "review":
            step["state"] = WorkflowState.COMPLETE.value
        if step["id"] == "action":
            step["state"] = WorkflowState.ACTIVE.value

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
