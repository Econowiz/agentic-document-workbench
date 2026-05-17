from typing import Protocol

from pydantic import BaseModel, ConfigDict

from app.core.settings import Settings


class ModelRequest(BaseModel):
    prompt: str
    schema_name: str | None = None


class ModelResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    provider: str
    content: str
    structured: dict[str, object]


class ModelProvider(Protocol):
    name: str

    async def generate_structured(self, request: ModelRequest) -> ModelResponse:
        """Return a structured response for a model request."""


class FakeProvider:
    name = "fake"

    async def generate_structured(self, request: ModelRequest) -> ModelResponse:
        if request.schema_name == "procurement.notice.v1":
            from app.domains.procurement.fixtures import build_ted_143002_notice_payload

            return ModelResponse(
                provider=self.name,
                content="Deterministic fake extraction for TED 143002-2026.",
                structured=build_ted_143002_notice_payload(),
            )

        return ModelResponse(
            provider=self.name,
            content="Deterministic fake response for Phase 0.",
            structured={
                "schema_name": request.schema_name or "unspecified",
                "status": "stubbed",
                "prompt_length": len(request.prompt),
            },
        )


class GeminiProvider:
    name = "gemini"

    def __init__(self, settings: Settings):
        self.settings = settings

    async def generate_structured(self, request: ModelRequest) -> ModelResponse:
        try:
            from google import genai
        except ImportError as exc:
            msg = "GeminiProvider requires the google-genai package."
            raise RuntimeError(msg) from exc

        if self.settings.gemini_api_surface != "vertex":
            if not self.settings.gemini_api_key:
                msg = "GEMINI_API_KEY is required when GEMINI_API_SURFACE is not vertex."
                raise RuntimeError(msg)
            client = genai.Client(api_key=self.settings.gemini_api_key)
        else:
            if not self.settings.gemini_project_id:
                msg = "GEMINI_PROJECT_ID is required for Vertex AI Gemini."
                raise RuntimeError(msg)
            client = genai.Client(
                vertexai=True,
                project=self.settings.gemini_project_id,
                location=self.settings.gemini_location,
            )

        response = client.models.generate_content(
            model=self.settings.gemini_model,
            contents=(
                "Return strict JSON for schema "
                f"{request.schema_name or 'unspecified'}.\n\n{request.prompt}"
            ),
        )
        content = response.text or "{}"
        import json

        return ModelResponse(
            provider=self.name,
            content=content,
            structured=json.loads(content),
        )


def get_model_provider(provider_name: str, settings: Settings | None = None) -> ModelProvider:
    normalized = provider_name.lower()
    if normalized == "fake":
        return FakeProvider()
    if normalized == "gemini":
        if settings is None:
            msg = "Settings are required to build GeminiProvider."
            raise ValueError(msg)
        return GeminiProvider(settings)
    msg = f"Unsupported model provider: {provider_name}"
    raise ValueError(msg)
