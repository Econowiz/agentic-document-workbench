import os

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.model_provider import FakeProvider
from app.domains.runs import build_demo_run
from app.persistence.models import Base
from app.persistence.run_repository import RunRepository


@pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"),
    reason="Set TEST_DATABASE_URL to run the real Postgres persistence test.",
)
@pytest.mark.asyncio
async def test_postgres_repository_round_trip() -> None:
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    run = await build_demo_run(provider=FakeProvider())
    with session_factory() as session:
        persisted = RunRepository(session).upsert_run(run)

    assert persisted.id == run.id
    assert persisted.document.lot_count == 3
    assert len(persisted.audit_events) == 5
