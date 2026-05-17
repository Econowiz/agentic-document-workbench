import pytest

from app.core.model_provider import FakeProvider, GeminiProvider, ModelRequest, get_model_provider
from app.core.settings import Settings
from app.domains.procurement.evals import (
    PROCUREMENT_EVAL_PREDICTION_SCHEMA,
    EvalPrediction,
)
from app.domains.procurement.schemas import (
    PROCUREMENT_NOTICE_SCHEMA,
    ProcurementNotice,
)


@pytest.mark.asyncio
async def test_fake_provider_returns_deterministic_stub() -> None:
    provider = FakeProvider()
    prompt = "Extract the procurement notice."

    response = await provider.generate_structured(
        ModelRequest(prompt=prompt, schema_name="Notice")
    )

    assert response.provider == "fake"
    assert response.structured == {
        "schema_name": "Notice",
        "status": "stubbed",
        "prompt_length": len(prompt),
    }


def test_provider_factory_wires_fake_and_gemini() -> None:
    assert get_model_provider("fake").name == "fake"

    settings = Settings(model_provider="gemini", gemini_project_id="demo-project")
    provider = get_model_provider("gemini", settings=settings)
    assert isinstance(provider, GeminiProvider)

    with pytest.raises(ValueError, match="Unsupported model provider"):
        get_model_provider("claude")


@pytest.mark.asyncio
async def test_fake_provider_returns_procurement_notice_fixture() -> None:
    provider = FakeProvider()

    response = await provider.generate_structured(
        ModelRequest(prompt="Extract TED 143002-2026.", schema_name=PROCUREMENT_NOTICE_SCHEMA)
    )

    notice = ProcurementNotice.model_validate(response.structured)
    assert response.provider == "fake"
    assert notice.header.publication_number == "143002-2026"
    assert notice.project.procedure_type == "open"
    assert [lot.id for lot in notice.lots] == ["LOT-0001", "LOT-0002", "LOT-0003"]


@pytest.mark.asyncio
async def test_fake_provider_returns_xml_derived_eval_prediction() -> None:
    provider = FakeProvider()

    response = await provider.generate_structured(
        ModelRequest(
            prompt="Compare TED publication 143577-2026 against the XML oracle.",
            schema_name=PROCUREMENT_EVAL_PREDICTION_SCHEMA,
        )
    )

    prediction = EvalPrediction.model_validate(response.structured)
    assert response.provider == "fake"
    assert prediction.publication_number == "143577-2026"
    assert prediction.deadline_date == "2026-03-30"
    assert prediction.main_cpv == "45421146"
