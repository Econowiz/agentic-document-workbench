from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.core.model_provider import get_model_provider
from app.core.settings import get_settings
from app.domains.runs import DemoRun, build_demo_run
from app.persistence.run_repository import RunRepository

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("/sample", response_model=DemoRun)
async def sample_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider)
    run = await build_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    return RunRepository(session).upsert_run(run)
