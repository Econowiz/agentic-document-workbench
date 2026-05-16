# Agentic Document-to-Action Workbench

An operator console for turning messy business documents into validated, observable, auditable AI workflows with human approval, evals, and safe tool execution.

## Thesis

Most "AI for documents" demos stop at extraction. Real workflows fail somewhere between the parse and the downstream write: a field is wrong, a citation is hallucinated, a tool is called with the wrong scope, an action is duplicated, or a human reviewer never sees the uncertain output. This project treats those failure modes as first-class concerns.

It is not a chatbot, not a RAG tutorial, and not a prompt wrapper. It is a stateful LangGraph-style workflow that takes a real document (a Swiss tender or a Swiss court decision), extracts a typed schema, validates it, retrieves grounding evidence, routes low-confidence fields to human review, prepares a downstream action, gates the action behind authorization and approval, and only then executes against a mock ERP or document API. Every run produces a trace, an audit log, and an eval score.

Two verticals share one engine:

- **Procurement** (flagship): SIMAP / OpenTender-style documents to bid draft and mock ERP submission.
- **Legal**: Swiss court decisions to grounded research packet with citation-checked retrieval.

## Status

Phase 0 local skeleton. The backend and frontend shells exist, run locally, and use a FakeProvider by default. No extraction, LangGraph workflow, Gemini calls, auth, or production parser implementation yet.

## What this project proves

- Stateful agentic workflow orchestration with retries, branches, and human-in-the-loop.
- Unstructured documents to typed schemas with field-level evidence.
- Reliable tool and API calls behind authorization gates and idempotency keys.
- Evals as a product feature, not an afterthought, with a CI regression gate.
- Observability and traceability per run.
- Security boundaries against prompt injection inside uploaded documents.

## Repository

```
agentic-document-workbench/
  backend/        # FastAPI + Pydantic shell
  frontend/       # Vite React + Tailwind operator-console shell
  data/
    samples/      # real-world documents for the parser bake-off
    gold/         # curated gold labels for evals
  docs/
    DECISIONS.md
    PREFLIGHT.md
  docker-compose.yml
```

## Quickstart

```bash
cp .env.example .env
docker compose up --build
```

Then open:

- API health: `http://localhost:8000/health`
- UI shell: `http://localhost:5173`

No real model key is required. Phase 0 uses `MODEL_PROVIDER=fake`; Gemini is the first real paid provider later.

Local checks:

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/pytest

cd ../frontend
pnpm install
pnpm typecheck
pnpm test
```

## References

Full brief: [`docs/PROJECT_BRIEF.md`](docs/PROJECT_BRIEF.md) (copied into the repo to stay self-contained; original lives under `[local planning source]`).
