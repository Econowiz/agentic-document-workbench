from fastapi import APIRouter

from app.domains.procurement.evals import EvalRun, run_procurement_evals

router = APIRouter(prefix="/evals", tags=["evals"])


@router.get("/latest", response_model=EvalRun)
def latest_evals() -> EvalRun:
    return run_procurement_evals()
