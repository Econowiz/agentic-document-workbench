import json

import pytest

from app.core.model_provider import (
    FakeProvider,
    GeminiProvider,
    ModelProviderConfigurationError,
    ModelProviderResponseError,
    ModelRequest,
    get_model_provider,
)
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


@pytest.mark.asyncio
async def test_gemini_provider_uses_eval_json_schema_config(monkeypatch) -> None:
    from google import genai

    captured: dict[str, object] = {}

    class FakeModels:
        def generate_content(self, **kwargs):
            captured.update(kwargs)

            class Response:
                text = json.dumps(
                    {
                        "publication_number": "143577-2026",
                        "language": "DEU",
                        "notice_type": "call",
                        "lot_count": 1,
                        "deadline_date": "2026-03-30",
                        "main_cpv": "45421146",
                        "evidence_count": 6,
                    }
                )

            return Response()

    class FakeClient:
        def __init__(self, **kwargs):
            captured["client"] = kwargs
            self.models = FakeModels()

    monkeypatch.setattr(genai, "Client", FakeClient)

    provider = GeminiProvider(Settings(gemini_project_id="demo-project"))
    response = await provider.generate_structured(
        ModelRequest(
            prompt="Compare TED publication 143577-2026 against the XML oracle.",
            schema_name=PROCUREMENT_EVAL_PREDICTION_SCHEMA,
        )
    )

    config = captured["config"]
    prediction = EvalPrediction.model_validate(response.structured)
    assert captured["client"] == {
        "vertexai": True,
        "project": "demo-project",
        "location": "europe-west4",
    }
    assert config.response_mime_type == "application/json"
    assert config.temperature == 0
    assert config.response_json_schema["title"] == "EvalPrediction"
    assert prediction.publication_number == "143577-2026"


@pytest.mark.asyncio
async def test_gemini_provider_rejects_malformed_json(monkeypatch) -> None:
    from google import genai

    class FakeModels:
        def generate_content(self, **kwargs):
            class Response:
                text = "not-json"

            return Response()

    class FakeClient:
        def __init__(self, **kwargs):
            self.models = FakeModels()

    monkeypatch.setattr(genai, "Client", FakeClient)

    provider = GeminiProvider(Settings(gemini_project_id="demo-project"))
    with pytest.raises(ModelProviderResponseError, match="malformed JSON"):
        await provider.generate_structured(
            ModelRequest(prompt="Return JSON.", schema_name=PROCUREMENT_EVAL_PREDICTION_SCHEMA)
        )


@pytest.mark.asyncio
async def test_gemini_provider_maps_permission_errors_to_configuration(monkeypatch) -> None:
    from google import genai
    from google.genai import errors

    class FakeModels:
        def generate_content(self, **kwargs):
            raise errors.ClientError(
                403,
                {"error": {"status": "PERMISSION_DENIED", "message": "billing disabled"}},
                None,
            )

    class FakeClient:
        def __init__(self, **kwargs):
            self.models = FakeModels()

    monkeypatch.setattr(genai, "Client", FakeClient)

    provider = GeminiProvider(Settings(gemini_project_id="demo-project"))
    with pytest.raises(ModelProviderConfigurationError, match="billing"):
        await provider.generate_structured(
            ModelRequest(prompt="Return JSON.", schema_name=PROCUREMENT_EVAL_PREDICTION_SCHEMA)
        )
