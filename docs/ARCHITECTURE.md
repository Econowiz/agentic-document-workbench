# Architecture

The MVP is a local Docker-first operator console: Vite/React frontend, FastAPI backend, Postgres for run/audit persistence, Redis reserved for later async work, and deterministic providers by default.

```mermaid
flowchart LR
  UI["React operator console"] --> API["FastAPI API"]
  API --> Runs["Run repository"]
  Runs --> PG["Postgres"]
  API --> Parser["PyMuPDF + cleanup"]
  API --> Provider["FakeProvider or GeminiProvider"]
  API --> Graph["LangGraph action wrapper"]
  Graph --> Security["Security scan"]
  Graph --> Action["Mock ERP action"]
  API --> Evals["Deterministic eval runner"]
```

## Workflow Shape

The visible procurement workflow is:

`uploaded -> parsed -> normalized -> validated -> review -> security_scan -> action`

Review correction moves the run into `ready_for_action`. The LangGraph wrapper then executes the deterministic action transitions: prepare, approve, execute. The wrapper is intentionally thin so evals can prove output neutrality before a larger graph is added.

## Provider Shape

`FakeProvider` remains default for tests, CI, and no-key demos. `GeminiProvider` is opt-in through environment configuration and defaults to Vertex AI in `europe-west4`.

## Persistence Shape

Runs, workflow steps, extracted notices, evidence, action payloads, and audit events are stored in the existing run records. The mock action payload stays in JSON for now to avoid a premature table split before a real downstream adapter exists.

## Eval Data Shape

Docker mounts `./data` read-only into the backend container. The eval endpoint reads gold labels from `data/gold` and derives predictions from the committed TED XML fixtures under `data/samples/ted`.
