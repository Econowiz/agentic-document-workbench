import pytest

from app.core.model_provider import FakeProvider
from app.domains.runs import build_demo_run
from app.persistence.models import AuditEventRecord, WorkflowRunRecord
from app.persistence.run_repository import RunRepository
from tests.db_helpers import build_sqlite_sessionmaker


@pytest.mark.asyncio
async def test_repository_upserts_and_loads_deterministic_run() -> None:
    session_factory = build_sqlite_sessionmaker()
    run = await build_demo_run(provider=FakeProvider())

    with session_factory() as session:
        repository = RunRepository(session)
        persisted = repository.upsert_run(run)
        persisted_again = repository.upsert_run(run)

        assert persisted.id == run.id
        assert persisted_again.id == run.id
        assert persisted_again.status == "waiting_for_human"
        assert persisted_again.document.lot_count == 3
        assert len(persisted_again.evidence) == 3
        assert [event.id for event in persisted_again.audit_events] == [
            "evt-run-created",
            "evt-pdf-parsed",
            "evt-fake-extraction",
            "evt-schema-validated",
            "evt-review-pending",
        ]
        assert session.query(WorkflowRunRecord).count() == 1
        assert session.query(AuditEventRecord).count() == 5

