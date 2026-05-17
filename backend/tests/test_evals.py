from app.domains.procurement.evals import run_procurement_evals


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
