from fastapi import APIRouter, HTTPException, Query
from pydantic import ValidationError

from app.core.model_provider import (
    ModelProviderConfigurationError,
    ModelProviderResponseError,
    get_model_provider,
)
from app.core.observability import get_observer
from app.core.settings import get_settings
from app.domains.legal.evals import LegalEvalRun, run_legal_retrieval_evals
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
    result = run_procurement_evals()
    observer = get_observer(get_settings())
    observer.record(
        trace_id=result.id,
        name="eval.procurement",
        metadata={"status": result.status, "sample_count": len(result.samples)},
    )
    return result


@router.get("/legal/latest", response_model=LegalEvalRun)
def latest_legal_evals() -> LegalEvalRun:
    result = run_legal_retrieval_evals()
    observer = get_observer(get_settings())
    observer.record(
        trace_id=result.id,
        name="eval.legal_retrieval",
        metadata={"status": result.status, "query_count": len(result.samples)},
    )
    return result


@router.get("/model-comparison", response_model=EvalComparisonRun)
async def model_comparison(
    provider: str = Query(default=DEFAULT_EVAL_CANDIDATE_PROVIDER),
) -> EvalComparisonRun:
    settings = get_settings()
    try:
        candidate_provider = get_model_provider(provider, settings=settings)
        result = await run_model_comparison(candidate_provider)
        observer = get_observer(settings)
        observer.record(
            trace_id=result.id,
            name="eval.provider_comparison",
            metadata={"status": result.status, "candidate_provider": result.candidate_provider},
        )
        return result
    except ModelProviderConfigurationError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except (ModelProviderResponseError, ValidationError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
