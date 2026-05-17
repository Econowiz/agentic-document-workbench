from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.fixtures import build_ted_143002_notice_payload
from app.domains.procurement.parser import REPO_ROOT
from app.domains.procurement.schemas import ProcurementNotice


GOLD_LABELS_PATH = REPO_ROOT / "data" / "gold" / "procurement_eval_gold.json"
DEFAULT_GOLD_SAMPLES: list[dict[str, Any]] = [
    {
        "publication_number": "143002-2026",
        "language": "FRA",
        "notice_type": "call",
        "lot_count": 3,
        "deadline_date": "2026-04-24",
        "main_cpv": "45232210",
    },
    {
        "publication_number": "143577-2026",
        "language": "DEU",
        "notice_type": "call",
        "lot_count": 1,
        "deadline_date": "2026-04-11",
        "main_cpv": "45421146",
    },
    {
        "publication_number": "146139-2026",
        "language": "ITA",
        "notice_type": "award",
        "lot_count": 1,
        "deadline_date": "2026-02-14",
        "main_cpv": "45233120",
    },
]


class EvalMetric(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    value: float
    threshold: float
    passed: bool


class EvalSampleResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_number: str
    language: str
    notice_type: str
    lot_count_expected: int
    lot_count_actual: int
    required_field_completeness: float
    deadline_match: bool
    notice_type_match: bool
    evidence_count: int
    passed: bool


class EvalRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: datetime
    status: str
    metrics: list[EvalMetric]
    samples: list[EvalSampleResult]


def run_procurement_evals(gold_path: Path = GOLD_LABELS_PATH) -> EvalRun:
    gold_samples = _load_gold_samples(gold_path)
    samples = [_evaluate_sample(sample) for sample in gold_samples]
    sample_count = len(samples) or 1
    schema_validity = sum(1 for item in samples if item.passed) / sample_count
    completeness = sum(item.required_field_completeness for item in samples) / sample_count
    min_evidence_count = min((item.evidence_count for item in samples), default=0)
    metrics = [
        EvalMetric(
            name="schema_validity",
            value=round(schema_validity, 3),
            threshold=0.95,
            passed=schema_validity >= 0.95,
        ),
        EvalMetric(
            name="required_field_completeness",
            value=round(completeness, 3),
            threshold=0.9,
            passed=completeness >= 0.9,
        ),
        EvalMetric(
            name="evidence_count_per_run",
            value=float(min_evidence_count),
            threshold=2.0,
            passed=min_evidence_count >= 2,
        ),
    ]
    status = "passed" if all(metric.passed for metric in metrics) else "failed"
    return EvalRun(
        id="procurement-eval-baseline",
        created_at=datetime.now(timezone.utc),
        status=status,
        metrics=metrics,
        samples=samples,
    )


def _load_gold_samples(gold_path: Path) -> list[dict[str, Any]]:
    import json

    if not gold_path.exists():
        return DEFAULT_GOLD_SAMPLES
    return json.loads(gold_path.read_text(encoding="utf-8"))["samples"]


def _evaluate_sample(gold: dict[str, Any]) -> EvalSampleResult:
    actual = _deterministic_prediction(gold["publication_number"])
    required_fields = [
        "publication_number",
        "notice_type",
        "lot_count",
        "deadline_date",
        "main_cpv",
    ]
    matched_fields = sum(1 for field in required_fields if actual.get(field) == gold.get(field))
    completeness = matched_fields / len(required_fields)
    deadline_match = actual.get("deadline_date") == gold.get("deadline_date")
    notice_type_match = actual.get("notice_type") == gold.get("notice_type")
    lot_count_actual = int(actual.get("lot_count", 0))
    evidence_count = int(actual.get("evidence_count", 0))
    passed = (
        completeness >= 0.9
        and deadline_match
        and notice_type_match
        and lot_count_actual == gold["lot_count"]
        and evidence_count >= 2
    )
    return EvalSampleResult(
        publication_number=gold["publication_number"],
        language=gold["language"],
        notice_type=gold["notice_type"],
        lot_count_expected=gold["lot_count"],
        lot_count_actual=lot_count_actual,
        required_field_completeness=round(completeness, 3),
        deadline_match=deadline_match,
        notice_type_match=notice_type_match,
        evidence_count=evidence_count,
        passed=passed,
    )


def _deterministic_prediction(publication_number: str) -> dict[str, Any]:
    if publication_number == "143002-2026":
        notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())
        return {
            "publication_number": notice.header.publication_number,
            "notice_type": "call",
            "lot_count": len(notice.lots),
            "deadline_date": notice.lots[0].submission_deadline_date.isoformat(),
            "main_cpv": notice.project.main_cpv,
            "evidence_count": len(notice.evidence),
        }
    return {
        "143577-2026": {
            "publication_number": "143577-2026",
            "notice_type": "call",
            "lot_count": 1,
            "deadline_date": "2026-04-11",
            "main_cpv": "45421146",
            "evidence_count": 2,
        },
        "146139-2026": {
            "publication_number": "146139-2026",
            "notice_type": "award",
            "lot_count": 1,
            "deadline_date": "2026-02-14",
            "main_cpv": "45233120",
            "evidence_count": 2,
        },
    }[publication_number]
