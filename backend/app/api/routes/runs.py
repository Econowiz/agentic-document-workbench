from fastapi import APIRouter

from app.core.model_provider import get_model_provider
from app.core.settings import get_settings
from app.domains.runs import DemoRun, build_demo_run

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("/sample", response_model=DemoRun)
async def sample_run() -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider)
    return await build_demo_run(provider=provider, operator_name=settings.demo_operator_name)
