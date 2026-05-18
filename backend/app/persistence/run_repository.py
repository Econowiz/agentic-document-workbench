from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.domains.runs import AuditEvent, DemoRun, RunSummary
from app.persistence.models import AuditEventRecord, WorkflowRunRecord


class RunRepository:
    def __init__(self, session: Session):
        self.session = session

    def upsert_run(self, run: DemoRun) -> DemoRun:
        run_id = str(run.id)
        now = datetime.now(tz=run.created_at.tzinfo)
        record = self.session.get(WorkflowRunRecord, run_id)
        if record is None:
            record = WorkflowRunRecord(id=run_id)
            self.session.add(record)

        record.domain = run.domain.value
        record.status = run.status.value
        record.created_at = run.created_at
        record.updated_at = now
        record.current_step = run.current_step
        record.document_title = run.document_title
        record.operator_name = run.operator_name
        record.trace_url = run.trace_url
        record.document = run.document.model_dump(mode="json")
        record.workflow_steps = [step.model_dump(mode="json") for step in run.workflow_steps]
        record.extracted_notice = run.extracted_notice.model_dump(mode="json")
        record.evidence = [item.model_dump(mode="json") for item in run.evidence]
        record.action_payload = run.action_payload
        record.audit_events = [
            AuditEventRecord(
                id=event.id,
                run_id=run_id,
                sequence=index,
                occurred_at=event.occurred_at,
                actor=event.actor,
                event_type=event.event_type,
                message=event.message,
            )
            for index, event in enumerate(run.audit_events, start=1)
        ]

        self.session.commit()
        return self.get_run(run_id)

    def list_runs(self) -> list[RunSummary]:
        records = self.session.scalars(
            select(WorkflowRunRecord)
            .options(selectinload(WorkflowRunRecord.audit_events))
            .order_by(WorkflowRunRecord.created_at.desc())
        ).all()
        return [self._summary_from_record(record) for record in records]

    def get_run(self, run_id: str) -> DemoRun:
        record = self.session.get(
            WorkflowRunRecord,
            run_id,
            options=[selectinload(WorkflowRunRecord.audit_events)],
        )
        if record is None:
            msg = f"Workflow run not found: {run_id}"
            raise LookupError(msg)

        return self._run_from_record(record)

    def _run_from_record(self, record: WorkflowRunRecord) -> DemoRun:
        events = [
            AuditEvent(
                id=event.id,
                occurred_at=event.occurred_at,
                actor=event.actor,
                event_type=event.event_type,
                message=event.message,
            )
            for event in record.audit_events
        ]
        return DemoRun.model_validate(
            {
                "id": record.id,
                "domain": record.domain,
                "status": record.status,
                "created_at": record.created_at,
                "current_step": record.current_step,
                "document_title": record.document_title,
                "operator_name": record.operator_name,
                "trace_url": record.trace_url,
                "document": record.document,
                "workflow_steps": record.workflow_steps,
                "extracted_notice": record.extracted_notice,
                "evidence": record.evidence,
                "audit_events": [event.model_dump(mode="json") for event in events],
                "action_payload": record.action_payload,
            }
        )

    def _summary_from_record(self, record: WorkflowRunRecord) -> RunSummary:
        document = record.document
        return RunSummary.model_validate(
            {
                "id": record.id,
                "domain": record.domain,
                "status": record.status,
                "created_at": record.created_at,
                "current_step": record.current_step,
                "document_title": record.document_title,
                "operator_name": record.operator_name,
                "publication_number": document["publication_number"],
                "lot_count": document["lot_count"],
                "audit_event_count": len(record.audit_events),
            }
        )
