from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.core.model_provider import ModelProvider, ModelRequest
from app.domains.procurement.parser import REPO_ROOT, parse_ted_143002_pdf
from app.domains.procurement.schemas import (
    PROCUREMENT_NOTICE_SCHEMA,
    EvidenceSnippet,
    ProcurementNotice,
    WorkflowState,
)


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


async def build_demo_run(
    provider: ModelProvider,
    operator_name: str = "Demo Operator",
) -> DemoRun:
    parsed_document = parse_ted_143002_pdf()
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
    timestamp = datetime.fromisoformat("2026-05-17T08:00:00+02:00")

    return DemoRun(
        id=UUID("11111111-2222-4333-8444-555555555555"),
        domain=RunDomain.PROCUREMENT,
        status=RunStatus.WAITING_FOR_HUMAN,
        created_at=timestamp,
        current_step="review",
        document_title=document_title,
        operator_name=operator_name,
        document=RunDocument(
            publication_number=publication_number,
            title=document_title,
            source_path=str(parsed_document.source_path.relative_to(REPO_ROOT)),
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
                id="evt-run-created",
                occurred_at=timestamp,
                actor=operator_name,
                event_type="run.created",
                message=f"Deterministic procurement run created for TED {publication_number}.",
            ),
            AuditEvent(
                id="evt-pdf-parsed",
                occurred_at=timestamp,
                actor="system",
                event_type="document.parsed",
                message="PyMuPDF parser completed when the local TED PDF was available.",
            ),
            AuditEvent(
                id="evt-fake-extraction",
                occurred_at=timestamp,
                actor="fake-provider",
                event_type="extraction.completed",
                message="FakeProvider returned the committed procurement.notice.v1 fixture.",
            ),
            AuditEvent(
                id="evt-schema-validated",
                occurred_at=timestamp,
                actor="system",
                event_type="schema.validated",
                message="Pydantic validation passed for procurement.notice.v1.",
            ),
            AuditEvent(
                id="evt-review-pending",
                occurred_at=timestamp,
                actor="system",
                event_type="review.pending",
                message="Run is waiting for human review; downstream action is disabled.",
            ),
        ],
        action_payload=None,
    )
