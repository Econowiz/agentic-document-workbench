import pytest

from app.core.model_provider import FakeProvider
from app.domains.procurement.evals import (
    EvalPrediction,
    run_model_comparison,
    extract_eval_prediction_from_ted_xml,
    run_procurement_evals,
)


def test_procurement_evals_cover_three_ted_samples() -> None:
    result = run_procurement_evals()

    assert result.status == "passed"
    assert {sample.publication_number for sample in result.samples} == {
        "143002-2026",
        "143577-2026",
        "146139-2026",
    }
    assert {metric.name: metric.passed for metric in result.metrics} == {
        "schema_validity": True,
        "required_field_completeness": True,
        "evidence_count_per_run": True,
    }


def test_eval_predictions_are_extracted_from_ted_xml() -> None:
    call_notice = extract_eval_prediction_from_ted_xml("143577-2026")
    award_notice = extract_eval_prediction_from_ted_xml("146139-2026")

    assert call_notice.deadline_date == "2026-03-30"
    assert call_notice.main_cpv == "45421146"
    assert call_notice.lot_count == 1

    assert award_notice.notice_type == "award"
    assert award_notice.deadline_date is None
    assert award_notice.main_cpv == "45000000"


def test_eval_prediction_normalizes_provider_formatting() -> None:
    prediction = EvalPrediction(
        publication_number="00143002-2026",
        language="FRA",
        notice_type="call",
        lot_count=3,
        deadline_date="2026-04-24+02:00",
        main_cpv="45232210",
        evidence_count=8,
    )

    assert prediction.publication_number == "143002-2026"
    assert prediction.deadline_date == "2026-04-24"


@pytest.mark.asyncio
async def test_model_comparison_uses_provider_against_xml_baseline() -> None:
    result = await run_model_comparison(FakeProvider())

    assert result.status == "passed"
    assert result.baseline_provider == "ted_xml"
    assert result.candidate_provider == "fake"
    assert {sample.publication_number for sample in result.samples} == {
        "143002-2026",
        "143577-2026",
        "146139-2026",
    }
    assert all(sample.baseline == sample.candidate for sample in result.samples)
