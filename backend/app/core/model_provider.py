from typing import Protocol

from pydantic import BaseModel, ConfigDict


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


def get_model_provider(provider_name: str) -> ModelProvider:
    if provider_name != "fake":
        msg = "Only FakeProvider is wired in Phase 0."
        raise ValueError(msg)
    return FakeProvider()
