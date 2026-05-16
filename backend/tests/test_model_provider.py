import pytest

from app.core.model_provider import FakeProvider, ModelRequest, get_model_provider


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
