from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any
from xml.etree import ElementTree

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.parser import REPO_ROOT


GOLD_LABELS_PATH = REPO_ROOT / "data" / "gold" / "procurement_eval_gold.json"
TED_XML_DIR = REPO_ROOT / "data" / "samples" / "ted"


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


def extract_eval_prediction_from_ted_xml(
    publication_number: str,
    xml_dir: Path = TED_XML_DIR,
) -> dict[str, Any]:
    xml_path = xml_dir / f"{publication_number}.xml"
    root = ElementTree.parse(xml_path).getroot()
    notice_type = _notice_type_from_root(root)
    lot_ids = sorted(set(_texts(root, "ID", prefix="LOT-")))
    deadline_date = _submission_deadline_date(root) if notice_type == "call" else None
    prediction = {
        "publication_number": _publication_number(root),
        "language": _first_text(root, "NoticeLanguageCode"),
        "notice_type": notice_type,
        "lot_count": len(lot_ids),
        "deadline_date": deadline_date,
        "main_cpv": _main_cpv(root),
    }
    prediction["evidence_count"] = _evidence_count(prediction, lot_ids)
    return prediction


def _load_gold_samples(gold_path: Path) -> list[dict[str, Any]]:
    return json.loads(gold_path.read_text(encoding="utf-8"))["samples"]


def _evaluate_sample(gold: dict[str, Any]) -> EvalSampleResult:
    actual = extract_eval_prediction_from_ted_xml(gold["publication_number"])
    required_fields = _required_fields(gold["notice_type"])
    matched_fields = sum(1 for field in required_fields if actual.get(field) == gold.get(field))
    completeness = matched_fields / len(required_fields)
    deadline_match = _deadline_matches(gold, actual)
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


def _required_fields(notice_type: str) -> list[str]:
    fields = ["publication_number", "language", "notice_type", "lot_count", "main_cpv"]
    if notice_type == "call":
        fields.append("deadline_date")
    return fields


def _deadline_matches(gold: dict[str, Any], actual: dict[str, Any]) -> bool:
    if gold["notice_type"] != "call":
        return gold.get("deadline_date") is None and actual.get("deadline_date") is None
    return actual.get("deadline_date") == gold.get("deadline_date")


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
