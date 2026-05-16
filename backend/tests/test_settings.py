from app.core.settings import Settings


def test_default_model_provider_is_fake() -> None:
    settings = Settings()

    assert settings.model_provider == "fake"
    assert settings.gemini_api_key is None

