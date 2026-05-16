from fastapi import APIRouter

from app.core.settings import get_settings
from app.domains.runs import DemoRun, build_demo_run

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("/sample", response_model=DemoRun)
def sample_run() -> DemoRun:
    settings = get_settings()
    return build_demo_run(operator_name=settings.demo_operator_name)
