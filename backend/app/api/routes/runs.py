from uuid import UUID, uuid4

from fastapi import APIRouter, File, UploadFile
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.core.model_provider import get_model_provider
from app.core.observability import get_observer
from app.core.settings import get_settings
from app.core.uploads import store_pdf_upload
from app.domains.runs import (
    ActionRequest,
    ActionStateError,
    DemoRun,
    ReviewCorrection,
    RunSummary,
    apply_review_correction,
    build_demo_run,
    build_legal_demo_run,
    build_new_legal_demo_run,
    build_new_demo_run,
)
from app.domains.procurement.workflow import run_action_transition_graph
from app.persistence.run_repository import RunRepository

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("/sample", response_model=DemoRun)
async def sample_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider, settings=settings)
    run = await build_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    run = attach_observability(run, settings, ["parse", "extract", "validate", "review.pending"])
    return RunRepository(session).upsert_run(run)


@router.get("/legal/sample", response_model=DemoRun)
async def legal_sample_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider, settings=settings)
    run = await build_legal_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    run = attach_observability(run, settings, ["legal.parse", "legal.citations", "legal.research_packet"])
    return RunRepository(session).upsert_run(run)


@router.get("", response_model=list[RunSummary])
def list_runs(session: Session = Depends(get_session)) -> list[RunSummary]:
    return RunRepository(session).list_runs()


@router.post("", response_model=DemoRun, status_code=status.HTTP_201_CREATED)
async def create_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider, settings=settings)
    run = await build_new_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    run = attach_observability(run, settings, ["parse", "extract", "validate", "review.pending"])
    return RunRepository(session).upsert_run(run)


@router.post("/legal", response_model=DemoRun, status_code=status.HTTP_201_CREATED)
async def create_legal_run(session: Session = Depends(get_session)) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider, settings=settings)
    run = await build_new_legal_demo_run(provider=provider, operator_name=settings.demo_operator_name)
    run = attach_observability(run, settings, ["legal.parse", "legal.citations", "legal.research_packet"])
    return RunRepository(session).upsert_run(run)


@router.post("/upload", response_model=DemoRun, status_code=status.HTTP_201_CREATED)
async def upload_run(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
) -> DemoRun:
    settings = get_settings()
    provider = get_model_provider(settings.model_provider, settings=settings)
    run_id = uuid4()
    source_path = await store_pdf_upload(
        file,
        run_id=run_id,
        upload_storage_dir=settings.upload_storage_dir,
        max_upload_bytes=settings.max_upload_bytes,
    )
    run = await build_new_demo_run(
        provider=provider,
        operator_name=settings.demo_operator_name,
        source_path=source_path,
        run_id=run_id,
    )
    run = attach_observability(run, settings, ["upload", "parse", "extract", "validate", "review.pending"])
    return RunRepository(session).upsert_run(run)


@router.post("/{run_id}/review/correction", response_model=DemoRun)
def apply_correction(
    run_id: UUID,
    correction: ReviewCorrection,
    session: Session = Depends(get_session),
) -> DemoRun:
    settings = get_settings()
    repository = RunRepository(session)
    try:
        run = repository.get_run(str(run_id))
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc

    corrected = apply_review_correction(
        run=run,
        correction=correction,
        actor=settings.demo_operator_name,
    )
    corrected = attach_observability(corrected, settings, ["human_review.correction_applied"])
    return repository.upsert_run(corrected)


@router.post("/{run_id}/action/prepare", response_model=DemoRun)
def prepare_run_action(
    run_id: UUID,
    request: ActionRequest | None = None,
    session: Session = Depends(get_session),
) -> DemoRun:
    settings = get_settings()
    repository = RunRepository(session)
    try:
        run = repository.get_run(str(run_id))
        prepared = run_action_transition_graph(
            run=run,
            actor=settings.demo_operator_name,
            transition="prepare",
        )
        prepared = attach_observability(prepared, settings, ["security_scan", "action.prepare"])
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
    except ActionStateError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return repository.upsert_run(prepared)


@router.post("/{run_id}/action/approve", response_model=DemoRun)
def approve_run_action(
    run_id: UUID,
    request: ActionRequest | None = None,
    session: Session = Depends(get_session),
) -> DemoRun:
    settings = get_settings()
    repository = RunRepository(session)
    try:
        run = repository.get_run(str(run_id))
        approved = run_action_transition_graph(
            run=run,
            actor=settings.demo_operator_name,
            transition="approve",
        )
        approved = attach_observability(approved, settings, ["action.approve"])
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
    except ActionStateError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return repository.upsert_run(approved)


@router.post("/{run_id}/action/execute", response_model=DemoRun)
def execute_run_action(
    run_id: UUID,
    request: ActionRequest | None = None,
    session: Session = Depends(get_session),
) -> DemoRun:
    settings = get_settings()
    repository = RunRepository(session)
    try:
        run = repository.get_run(str(run_id))
        executed = run_action_transition_graph(
            run=run,
            actor=settings.demo_operator_name,
            transition="execute",
        )
        executed = attach_observability(executed, settings, ["tool.authorization", "action.execute"])
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc
    except ActionStateError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return repository.upsert_run(executed)


@router.get("/{run_id}", response_model=DemoRun)
def get_run(run_id: UUID, session: Session = Depends(get_session)) -> DemoRun:
    try:
        return RunRepository(session).get_run(str(run_id))
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Run not found") from exc


def attach_observability(run: DemoRun, settings, event_names: list[str]) -> DemoRun:
    observer = get_observer(settings)
    trace_url = observer.trace_url_for(str(run.id))
    traced_run = run.model_copy(update={"trace_url": trace_url or run.trace_url})
    for event_name in event_names:
        observer.record(
            trace_id=str(run.id),
            name=event_name,
            metadata={
                "domain": run.domain.value,
                "status": run.status.value,
                "current_step": run.current_step,
                "document": run.document.publication_number,
            },
        )
    return traced_run
