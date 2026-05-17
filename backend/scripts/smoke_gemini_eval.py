from __future__ import annotations

import asyncio
import warnings

from pydantic import ValidationError

from app.core.model_provider import (
    GeminiProvider,
    ModelProviderConfigurationError,
    ModelProviderResponseError,
)
from app.core.settings import Settings
from app.domains.procurement.evals import run_model_comparison

warnings.filterwarnings(
    "ignore",
    message="Your application has authenticated using end user credentials.*",
    category=UserWarning,
)


async def main() -> int:
    settings = Settings(model_provider="gemini")
    try:
        result = await run_model_comparison(GeminiProvider(settings))
    except ModelProviderConfigurationError as exc:
        print(f"configuration_error: {exc}")
        return 2
    except ModelProviderResponseError as exc:
        print(f"provider_response_error: {exc}")
        return 3
    except ValidationError as exc:
        print(f"provider_response_error: {exc}")
        return 3

    print(f"provider: {result.candidate_provider}")
    print(f"baseline: {result.baseline_provider}")
    print(f"status: {result.status}")
    for metric in result.metrics:
        outcome = "pass" if metric.passed else "fail"
        print(f"metric: {metric.name}={metric.value} threshold={metric.threshold} {outcome}")
    for sample in result.samples:
        outcome = "pass" if sample.passed else "fail"
        print(f"sample: {sample.publication_number} {sample.notice_type} {outcome}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
