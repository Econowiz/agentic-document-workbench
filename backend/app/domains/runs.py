from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict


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


def build_demo_run(operator_name: str = "Demo Operator") -> DemoRun:
    return DemoRun(
        id=uuid4(),
        domain=RunDomain.PROCUREMENT,
        status=RunStatus.PENDING,
        created_at=datetime.now(UTC),
        current_step="ready",
        document_title="TED Swiss notice sample",
        operator_name=operator_name,
    )
