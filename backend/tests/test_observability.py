import sys
import types

from app.core.observability import NoopObserver, get_observer
from app.core.settings import Settings


def test_observer_defaults_to_noop_without_langfuse_config() -> None:
    observer = get_observer(Settings())

    assert isinstance(observer, NoopObserver)
    assert observer.trace_url_for("run-1") is None
    observer.record(trace_id="run-1", name="parse", metadata={"ok": True})


def test_langfuse_observer_uses_mocked_client(monkeypatch) -> None:
    captured: dict[str, object] = {"spans": []}

    class FakeTrace:
        def span(self, **kwargs):
            captured["spans"].append(kwargs)

    class FakeLangfuse:
        def __init__(self, **kwargs):
            captured["client"] = kwargs

        def trace(self, **kwargs):
            captured["trace"] = kwargs
            return FakeTrace()

        def flush(self):
            captured["flushed"] = True

    monkeypatch.setitem(sys.modules, "langfuse", types.SimpleNamespace(Langfuse=FakeLangfuse))

    observer = get_observer(
        Settings(
            langfuse_enabled=True,
            langfuse_host="https://langfuse.example.test",
            langfuse_public_key="pk-test",
            langfuse_secret_key="sk-test",
        )
    )
    observer.record(trace_id="run-1", name="validate", metadata={"schema": "ok"})

    assert observer.trace_url_for("run-1") == "https://langfuse.example.test/trace/run-1"
    assert captured["client"] == {
        "public_key": "pk-test",
        "secret_key": "sk-test",
        "host": "https://langfuse.example.test",
    }
    assert captured["trace"] == {
        "id": "run-1",
        "name": "workflow:run-1",
        "metadata": {"run_id": "run-1"},
    }
    assert captured["spans"] == [{"name": "validate", "metadata": {"schema": "ok"}}]
    assert captured["flushed"] is True
