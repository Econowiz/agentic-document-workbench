from datetime import datetime, timezone
import json
from pathlib import Path
import re
from typing import TYPE_CHECKING, Any
from xml.etree import ElementTree

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.domains.procurement.fixtures import build_ted_143002_notice_payload
from app.domains.procurement.parser import REPO_ROOT
from app.domains.procurement.schemas import ProcurementNotice

if TYPE_CHECKING:
    from app.core.model_provider import ModelProvider


GOLD_LABELS_PATH = REPO_ROOT / "data" / "gold" / "procurement_eval_gold.json"
TED_XML_DIR = REPO_ROOT / "data" / "samples" / "ted"
BASELINE_PROVIDER = "ted_xml"
DEFAULT_EVAL_CANDIDATE_PROVIDER = "fake"
PROCUREMENT_EVAL_PREDICTION_SCHEMA = "procurement.eval_prediction.v1"
TED_PUBLICATION_ID_PATTERN = re.compile(r"^0*(\d+)-(\d{4})$")
DATE_PREFIX_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}")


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
    supplier_match_passed: bool | None = None
    passed: bool


class EvalPrediction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_number: str
    language: str
    notice_type: str
    lot_count: int = Field(ge=0)
    deadline_date: str | None
    main_cpv: str
    evidence_count: int = Field(ge=0)

    @field_validator("publication_number")
    @classmethod
    def normalize_publication_number(cls, value: str) -> str:
        match = TED_PUBLICATION_ID_PATTERN.match(value.strip())
        if not match:
            return value.strip()
        prefix, year = match.groups()
        return f"{prefix}-{year}"

    @field_validator("deadline_date")
    @classmethod
    def normalize_deadline_date(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        if not text:
            return None
        match = DATE_PREFIX_PATTERN.match(text)
        return match.group(0) if match else text


class EvalRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: datetime
    status: str
    metrics: list[EvalMetric]
    samples: list[EvalSampleResult]


class EvalComparisonSample(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_number: str
    notice_type: str
    baseline: EvalPrediction
    candidate: EvalPrediction
    field_matches: dict[str, bool]
    required_field_completeness: float
    passed: bool


class EvalComparisonRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: datetime
    baseline_provider: str
    candidate_provider: str
    status: str
    metrics: list[EvalMetric]
    samples: list[EvalComparisonSample]


def run_procurement_evals(gold_path: Path = GOLD_LABELS_PATH) -> EvalRun:
    gold_samples = _load_gold_samples(gold_path)
    samples = [_evaluate_sample(sample) for sample in gold_samples]
    sample_count = len(samples) or 1
    schema_validity = sum(1 for item in samples if item.passed) / sample_count
    completeness = sum(item.required_field_completeness for item in samples) / sample_count
    min_evidence_count = min((item.evidence_count for item in samples), default=0)
    supplier_match_score = _supplier_match_score()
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
        EvalMetric(
            name="supplier_top_match",
            value=supplier_match_score,
            threshold=1.0,
            passed=supplier_match_score >= 1.0,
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


def extract_eval_prediction_from_ted_xml(
    publication_number: str,
    xml_dir: Path = TED_XML_DIR,
) -> EvalPrediction:
    xml_path = xml_dir / f"{publication_number}.xml"
    root = ElementTree.parse(xml_path).getroot()
    notice_type = _notice_type_from_root(root)
    lot_ids = sorted(set(_texts(root, "ID", prefix="LOT-")))
    deadline_date = _submission_deadline_date(root) if notice_type == "call" else None
    publication_number_value = _required_xml_text(_publication_number(root), "publication number")
    language = _required_xml_text(_first_text(root, "NoticeLanguageCode"), "notice language")
    main_cpv = _required_xml_text(_main_cpv(root), "main CPV")
    prediction = EvalPrediction(
        publication_number=publication_number_value,
        language=language,
        notice_type=notice_type,
        lot_count=len(lot_ids),
        deadline_date=deadline_date,
        main_cpv=main_cpv,
        evidence_count=_evidence_count(
            {
                "publication_number": publication_number_value,
                "language": language,
                "notice_type": notice_type,
                "deadline_date": deadline_date,
                "main_cpv": main_cpv,
            },
            lot_ids,
        ),
    )
    return prediction


async def run_model_comparison(
    provider: "ModelProvider",
    gold_path: Path = GOLD_LABELS_PATH,
    xml_dir: Path = TED_XML_DIR,
) -> EvalComparisonRun:
    gold_samples = _load_gold_samples(gold_path)
    samples = [
        await _compare_provider_prediction(provider, sample["publication_number"], xml_dir)
        for sample in gold_samples
    ]
    sample_count = len(samples) or 1
    schema_validity = sum(1 for item in samples if item.passed) / sample_count
    completeness = sum(item.required_field_completeness for item in samples) / sample_count
    min_evidence_count = min((item.candidate.evidence_count for item in samples), default=0)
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
    return EvalComparisonRun(
        id=f"procurement-eval-comparison-{provider.name}",
        created_at=datetime.now(timezone.utc),
        baseline_provider=BASELINE_PROVIDER,
        candidate_provider=provider.name,
        status=status,
        metrics=metrics,
        samples=samples,
    )


def build_eval_prediction_prompt(
    publication_number: str,
    xml_dir: Path = TED_XML_DIR,
) -> str:
    xml_path = xml_dir / f"{publication_number}.xml"
    xml_text = xml_path.read_text(encoding="utf-8")
    return (
        "Extract a compact procurement eval prediction as strict JSON for schema "
        f"{PROCUREMENT_EVAL_PREDICTION_SCHEMA}. Include only these fields: "
        "publication_number, language, notice_type, lot_count, deadline_date, main_cpv, "
        "evidence_count. Use notice_type 'call' for ContractNotice and 'award' for "
        "ContractAwardNotice. Normalize publication_number by removing insignificant "
        "leading zeros before the hyphen. Use date-only YYYY-MM-DD for deadline_date; "
        "drop time and timezone suffixes. Use null for deadline_date on award notices. "
        "Set evidence_count to the number of non-empty evidence-bearing values among "
        "publication_number, language, notice_type, main_cpv, deadline_date, plus the "
        "number of distinct LOT-* identifiers present in the XML. Return JSON only.\n\n"
        f"publication_number: {publication_number}\n\n"
        "TED XML source:\n"
        f"{xml_text}"
    )


def _load_gold_samples(gold_path: Path) -> list[dict[str, Any]]:
    return json.loads(gold_path.read_text(encoding="utf-8"))["samples"]


def _evaluate_sample(gold: dict[str, Any]) -> EvalSampleResult:
    actual = extract_eval_prediction_from_ted_xml(gold["publication_number"])
    required_fields = _required_fields(gold["notice_type"])
    actual_data = actual.model_dump()
    matched_fields = sum(1 for field in required_fields if actual_data.get(field) == gold.get(field))
    completeness = matched_fields / len(required_fields)
    deadline_match = _deadline_matches(gold, actual_data)
    notice_type_match = actual.notice_type == gold.get("notice_type")
    lot_count_actual = actual.lot_count
    evidence_count = actual.evidence_count
    supplier_match_passed = _sample_supplier_match_passed(gold["publication_number"])
    passed = (
        completeness >= 0.9
        and deadline_match
        and notice_type_match
        and lot_count_actual == gold["lot_count"]
        and evidence_count >= 2
        and (supplier_match_passed is not False)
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
        supplier_match_passed=supplier_match_passed,
        passed=passed,
    )


async def _compare_provider_prediction(
    provider: "ModelProvider",
    publication_number: str,
    xml_dir: Path,
) -> EvalComparisonSample:
    from app.core.model_provider import ModelRequest

    baseline = extract_eval_prediction_from_ted_xml(publication_number, xml_dir)
    response = await provider.generate_structured(
        ModelRequest(
            prompt=build_eval_prediction_prompt(publication_number, xml_dir),
            schema_name=PROCUREMENT_EVAL_PREDICTION_SCHEMA,
        )
    )
    candidate = EvalPrediction.model_validate(response.structured)
    required_fields = _required_fields(baseline.notice_type)
    baseline_data = baseline.model_dump()
    candidate_data = candidate.model_dump()
    field_matches = {
        field: candidate_data.get(field) == baseline_data.get(field)
        for field in required_fields
    }
    completeness = sum(1 for matched in field_matches.values() if matched) / len(required_fields)
    passed = (
        completeness >= 0.9
        and candidate.lot_count == baseline.lot_count
        and candidate.evidence_count >= 2
    )
    return EvalComparisonSample(
        publication_number=publication_number,
        notice_type=baseline.notice_type,
        baseline=baseline,
        candidate=candidate,
        field_matches=field_matches,
        required_field_completeness=round(completeness, 3),
        passed=passed,
    )


def _required_fields(notice_type: str) -> list[str]:
    fields = ["publication_number", "language", "notice_type", "lot_count", "main_cpv"]
    if notice_type == "call":
        fields.append("deadline_date")
    return fields


def _deadline_matches(gold: dict[str, Any], actual: dict[str, Any]) -> bool:
    if gold["notice_type"] != "call":
        return gold.get("deadline_date") is None and actual.get("deadline_date") is None
    return actual.get("deadline_date") == gold.get("deadline_date")


def _supplier_match_score() -> float:
    return 1.0 if _sample_supplier_match_passed("143002-2026") else 0.0


def _sample_supplier_match_passed(publication_number: str) -> bool | None:
    if publication_number != "143002-2026":
        return None
    notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())
    expected_top_matches = {
        "LOT-0001": "GRID-HTLS-001",
        "LOT-0002": "GRID-HTLS-001",
        "LOT-0003": "GRID-ISO-002",
    }
    actual_top_matches = {
        review.lot_id: review.supplier_matches[0].catalogue_ref
        for review in notice.display.lot_reviews
        if review.supplier_matches
    }
    return all(
        actual_top_matches.get(lot_id) == expected_ref
        for lot_id, expected_ref in expected_top_matches.items()
    )


def _required_xml_text(value: str | None, label: str) -> str:
    if value:
        return value
    msg = f"TED XML is missing required eval field: {label}"
    raise ValueError(msg)


def _notice_type_from_root(root: ElementTree.Element) -> str:
    root_name = _local_name(root.tag)
    if root_name == "ContractNotice":
        return "call"
    if root_name == "ContractAwardNotice":
        return "award"
    msg = f"Unsupported TED notice root: {root_name}"
    raise ValueError(msg)


def _publication_number(root: ElementTree.Element) -> str | None:
    ojs_id = _first_text(root, "NoticePublicationID")
    if not ojs_id or "-" not in ojs_id:
        return ojs_id
    prefix, year = ojs_id.split("-", maxsplit=1)
    return f"{prefix.lstrip('0')}-{year}"


def _main_cpv(root: ElementTree.Element) -> str | None:
    project = _first_child(root, "ProcurementProject")
    if project is None:
        return _first_text(root, "ItemClassificationCode")
    return _first_text(project, "ItemClassificationCode")


def _submission_deadline_date(root: ElementTree.Element) -> str | None:
    deadline_period = _first_descendant(root, "TenderSubmissionDeadlinePeriod")
    if deadline_period is None:
        return None
    deadline = _first_text(deadline_period, "EndDate")
    return deadline[:10] if deadline else None


def _evidence_count(prediction: dict[str, Any], lot_ids: list[str]) -> int:
    evidence_values: list[Any] = [
        prediction.get("publication_number"),
        prediction.get("language"),
        prediction.get("notice_type"),
        prediction.get("main_cpv"),
        prediction.get("deadline_date"),
    ]
    evidence_values.extend(lot_ids)
    return sum(1 for value in evidence_values if value)


def _first_child(element: ElementTree.Element, local_name: str) -> ElementTree.Element | None:
    for child in list(element):
        if _local_name(child.tag) == local_name:
            return child
    return None


def _first_descendant(element: ElementTree.Element, local_name: str) -> ElementTree.Element | None:
    for descendant in element.iter():
        if _local_name(descendant.tag) == local_name:
            return descendant
    return None


def _first_text(element: ElementTree.Element, local_name: str) -> str | None:
    for descendant in element.iter():
        if _local_name(descendant.tag) == local_name:
            text = (descendant.text or "").strip()
            if text:
                return text
    return None


def _texts(
    element: ElementTree.Element,
    local_name: str,
    *,
    prefix: str | None = None,
) -> list[str]:
    values: list[str] = []
    for descendant in element.iter():
        if _local_name(descendant.tag) != local_name:
            continue
        text = (descendant.text or "").strip()
        if text and (prefix is None or text.startswith(prefix)):
            values.append(text)
    return values


def _local_name(tag: str) -> str:
    return tag.rsplit("}", maxsplit=1)[-1]
