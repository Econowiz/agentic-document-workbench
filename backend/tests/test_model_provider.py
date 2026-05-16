import pytest

from app.core.model_provider import FakeProvider, ModelRequest, get_model_provider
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


def test_only_fake_provider_is_wired_in_phase_zero() -> None:
    assert get_model_provider("fake").name == "fake"

    with pytest.raises(ValueError, match="Only FakeProvider"):
        get_model_provider("gemini")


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
