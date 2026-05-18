# Architecture

The MVP is a local Docker-first operator console: Vite/React frontend, FastAPI backend, Postgres for run/audit persistence, Redis reserved for later async work, optional Langfuse export, and deterministic providers by default.

```mermaid
flowchart LR
  UI["React operator console"] --> API["FastAPI API"]
  API --> Runs["Run repository"]
  Runs --> PG["Postgres"]
  API --> Parser["PyMuPDF + cleanup"]
  API --> Provider["FakeProvider or GeminiProvider"]
  API --> Obs["No-op observer or Langfuse"]
  API --> Graph["LangGraph action wrapper"]
  Graph --> Security["Security scan"]
  Graph --> Action["Mock ERP action"]
  API --> Evals["Deterministic eval runner"]
  Evals --> LegalEval["Legal retrieval mini-corpus"]
```

## Workflow Shape

The visible procurement workflow is:

`uploaded -> parsed -> normalized -> validated -> review -> security_scan -> action`

Review correction moves the run into `ready_for_action`. The LangGraph wrapper then executes the deterministic action transitions: prepare, approve, execute. The wrapper is intentionally thin so evals can prove output neutrality before a larger graph is added.

## Provider Shape

`FakeProvider` remains default for tests, CI, and no-key demos. `GeminiProvider` is opt-in through environment configuration and defaults to Vertex AI in `europe-west4`.

## Persistence Shape

Runs, workflow steps, extracted notices, evidence, action payloads, optional trace URLs, and audit events are stored in the existing run records. The mock action payload stays in JSON for now to avoid a premature table split before a real downstream adapter exists.

## Eval Data Shape

Docker mounts `./data` read-only into the backend container. Procurement evals read gold labels from `data/gold`, derive predictions from the committed TED XML fixtures under `data/samples/ted`, and check the Swissgrid lots against a deterministic supplier catalogue. Legal evals use a committed mini-corpus and query set to calculate Precision@3, Recall@3, and citation grounding.

## Observability Shape

The default reviewer path uses local workflow state plus audit events. When `LANGFUSE_ENABLED=true` and Langfuse credentials are supplied, the backend records workflow spans and exposes a trace URL on the run. Missing Langfuse credentials do not affect the default no-key demo because the observer is a no-op unless explicitly enabled.

## Future Async Boundary

Redis is present in Docker as the intended queue boundary, but the demo remains synchronous so reviewers can run it deterministically. The future shape is:

```mermaid
sequenceDiagram
  participant UI as React UI
  participant API as FastAPI
  participant Redis as Redis queue
  participant Worker as Worker
  participant DB as Postgres
  UI->>API: upload/select document
  API->>Redis: enqueue run job
  Worker->>Redis: claim job
  Worker->>DB: persist parse/extract/eval/action state
  UI->>API: poll run status
  API->>DB: read latest run
```

The async worker is deferred until model calls or uploads become long-running enough to justify the extra moving part.
