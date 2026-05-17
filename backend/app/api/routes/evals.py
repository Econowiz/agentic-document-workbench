from fastapi import APIRouter, HTTPException, Query

from app.core.model_provider import get_model_provider
from app.core.settings import get_settings
from app.domains.procurement.evals import (
    DEFAULT_EVAL_CANDIDATE_PROVIDER,
    EvalComparisonRun,
    EvalRun,
    run_model_comparison,
    run_procurement_evals,
)

router = APIRouter(prefix="/evals", tags=["evals"])


@router.get("/latest", response_model=EvalRun)
def latest_evals() -> EvalRun:
    return run_procurement_evals()


@router.get("/model-comparison", response_model=EvalComparisonRun)
async def model_comparison(
    provider: str = Query(default=DEFAULT_EVAL_CANDIDATE_PROVIDER),
) -> EvalComparisonRun:
    settings = get_settings()
    try:
        candidate_provider = get_model_provider(provider, settings=settings)
        return await run_model_comparison(candidate_provider)
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
