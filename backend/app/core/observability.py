from dataclasses import dataclass
from importlib import import_module
from typing import Any, Protocol

from app.core.settings import Settings


class WorkflowObserver(Protocol):
    enabled: bool

    def trace_url_for(self, trace_id: str) -> str | None:
        """Return a user-facing trace URL when external tracing is enabled."""

    def record(self, *, trace_id: str, name: str, metadata: dict[str, Any] | None = None) -> None:
        """Record one workflow event."""


@dataclass
class NoopObserver:
    enabled: bool = False

    def trace_url_for(self, trace_id: str) -> str | None:
        return None

    def record(self, *, trace_id: str, name: str, metadata: dict[str, Any] | None = None) -> None:
        return None


class LangfuseObserver:
    enabled = True

    def __init__(self, settings: Settings):
        if not settings.langfuse_host:
            msg = "LANGFUSE_HOST is required when LANGFUSE_ENABLED=true."
            raise ValueError(msg)
        if not settings.langfuse_public_key or not settings.langfuse_secret_key:
            msg = "LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are required when LANGFUSE_ENABLED=true."
            raise ValueError(msg)

        module = import_module("langfuse")
        client_cls = getattr(module, "Langfuse")
        self.host = settings.langfuse_host.rstrip("/")
        self.client = client_cls(
            public_key=settings.langfuse_public_key,
            secret_key=settings.langfuse_secret_key,
            host=self.host,
        )

    def trace_url_for(self, trace_id: str) -> str | None:
        return f"{self.host}/trace/{trace_id}"

    def record(self, *, trace_id: str, name: str, metadata: dict[str, Any] | None = None) -> None:
        metadata = metadata or {}
        trace = self.client.trace(id=trace_id, name=f"workflow:{trace_id}", metadata={"run_id": trace_id})
        trace.span(name=name, metadata=metadata)
        flush = getattr(self.client, "flush", None)
        if callable(flush):
            flush()


def get_observer(settings: Settings) -> WorkflowObserver:
    if not settings.langfuse_enabled:
        return NoopObserver()
    return LangfuseObserver(settings)
