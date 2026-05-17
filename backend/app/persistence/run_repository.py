from datetime import datetime

from sqlalchemy.orm import Session

from app.domains.runs import AuditEvent, DemoRun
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

    def get_run(self, run_id: str) -> DemoRun:
        record = self.session.get(WorkflowRunRecord, run_id)
        if record is None:
            msg = f"Workflow run not found: {run_id}"
            raise LookupError(msg)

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
                "document": record.document,
                "workflow_steps": record.workflow_steps,
                "extracted_notice": record.extracted_notice,
                "evidence": record.evidence,
                "audit_events": [event.model_dump(mode="json") for event in events],
                "action_payload": record.action_payload,
            }
        )

