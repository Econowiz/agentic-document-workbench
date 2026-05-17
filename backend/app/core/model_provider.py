import json
from json import JSONDecodeError
import re
from typing import Protocol

from pydantic import BaseModel, ConfigDict

from app.core.settings import Settings

TED_PUBLICATION_PATTERN = re.compile(r"\b\d{6}-\d{4}\b")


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


class ModelProviderConfigurationError(RuntimeError):
    """Provider cannot run because local configuration or credentials are missing."""


class ModelProviderResponseError(RuntimeError):
    """Provider returned a response that cannot satisfy the requested contract."""


class FakeProvider:
    name = "fake"

    async def generate_structured(self, request: ModelRequest) -> ModelResponse:
        from app.domains.legal.schemas import LEGAL_DECISION_SCHEMA
        from app.domains.procurement.evals import PROCUREMENT_EVAL_PREDICTION_SCHEMA
        from app.domains.procurement.schemas import PROCUREMENT_NOTICE_SCHEMA

        if request.schema_name == LEGAL_DECISION_SCHEMA:
            from app.domains.legal.fixtures import build_legal_decision_payload

            return ModelResponse(
                provider=self.name,
                content="Deterministic fake extraction for BGer 4A_123/2025.",
                structured=build_legal_decision_payload(),
            )

        if request.schema_name == PROCUREMENT_NOTICE_SCHEMA:
            from app.domains.procurement.fixtures import build_ted_143002_notice_payload

            return ModelResponse(
                provider=self.name,
                content="Deterministic fake extraction for TED 143002-2026.",
                structured=build_ted_143002_notice_payload(),
            )

        if request.schema_name == PROCUREMENT_EVAL_PREDICTION_SCHEMA:
            from app.domains.procurement.evals import extract_eval_prediction_from_ted_xml

            publication_number = _publication_number_from_prompt(request.prompt)
            prediction = extract_eval_prediction_from_ted_xml(publication_number)
            return ModelResponse(
                provider=self.name,
                content=f"Deterministic fake eval prediction for TED {publication_number}.",
                structured=prediction.model_dump(),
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
            from google.genai import errors
            from google.auth.exceptions import DefaultCredentialsError
        except ImportError as exc:
            msg = "GeminiProvider requires the google-genai package."
            raise ModelProviderConfigurationError(msg) from exc

        if self.settings.gemini_api_surface != "vertex":
            if not self.settings.gemini_api_key:
                msg = "GEMINI_API_KEY is required when GEMINI_API_SURFACE is not vertex."
                raise ModelProviderConfigurationError(msg)
            client = genai.Client(api_key=self.settings.gemini_api_key)
        else:
            if not self.settings.gemini_project_id:
                msg = "GEMINI_PROJECT_ID is required for Vertex AI Gemini."
                raise ModelProviderConfigurationError(msg)
            try:
                client = genai.Client(
                    vertexai=True,
                    project=self.settings.gemini_project_id,
                    location=self.settings.gemini_location,
                )
            except DefaultCredentialsError as exc:
                msg = "Vertex AI Gemini requires Google ADC."
                raise ModelProviderConfigurationError(msg) from exc

        try:
            response = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=(
                    "Return strict JSON for schema "
                    f"{request.schema_name or 'unspecified'}.\n\n{request.prompt}"
                ),
                config=_generation_config_for_schema(request.schema_name),
            )
        except DefaultCredentialsError as exc:
            msg = "Vertex AI Gemini requires Google ADC."
            raise ModelProviderConfigurationError(msg) from exc
        except errors.ClientError as exc:
            status = getattr(exc, "status", None)
            if status in {401, 403, "PERMISSION_DENIED", "UNAUTHENTICATED"}:
                msg = (
                    "Vertex AI Gemini is not available for this project or credential. "
                    "Check ADC, project permissions, billing, and aiplatform.googleapis.com."
                )
                raise ModelProviderConfigurationError(msg) from exc
            msg = f"GeminiProvider request failed with status {status or 'unknown'}."
            raise ModelProviderResponseError(msg) from exc

        content = response.text or "{}"
        try:
            structured = json.loads(content)
        except JSONDecodeError as exc:
            msg = "GeminiProvider returned malformed JSON."
            raise ModelProviderResponseError(msg) from exc

        return ModelResponse(
            provider=self.name,
            content=content,
            structured=structured,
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


def _publication_number_from_prompt(prompt: str) -> str:
    match = TED_PUBLICATION_PATTERN.search(prompt)
    if match:
        return match.group(0)
    msg = "FakeProvider eval prediction requests must include a TED publication number."
    raise ValueError(msg)


def _generation_config_for_schema(schema_name: str | None):
    from google.genai import types

    config: dict[str, object] = {
        "response_mime_type": "application/json",
        "temperature": 0,
    }
    if schema_name == "procurement.eval_prediction.v1":
        from app.domains.procurement.evals import EvalPrediction

        config["response_json_schema"] = EvalPrediction.model_json_schema()
    return types.GenerateContentConfig(**config)
