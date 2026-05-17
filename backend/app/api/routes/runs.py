from uuid import UUID

from fastapi import APIRouter
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.core.model_provider import get_model_provider
from app.core.settings import get_settings
from app.domains.runs import DemoRun, RunSummary, build_demo_run, build_new_demo_run
from app.persistence.run_repository import RunRepository

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("/sample", response_model=DemoRun)
async def sample_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider)
    run = await build_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    return RunRepository(session).upsert_run(run)


@router.get("", response_model=list[RunSummary])
def list_runs(session: Session = Depends(get_session)) -> list[RunSummary]:
    return RunRepository(session).list_runs()


@router.post("", response_model=DemoRun, status_code=status.HTTP_201_CREATED)
async def create_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider)
    run = await build_new_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    return RunRepository(session).upsert_run(run)


@router.get("/{run_id}", response_model=DemoRun)
def get_run(run_id: UUID, session: Session = Depends(get_session)) -> DemoRun:
    try:
        return RunRepository(session).get_run(str(run_id))
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
