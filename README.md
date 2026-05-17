# Agentic Document-to-Action Workbench

An operator console for turning messy business documents into validated, observable, auditable AI workflows with human approval, evals, and safe tool execution.

## Thesis

Most "AI for documents" demos stop at extraction. Real workflows fail somewhere between the parse and the downstream write: a field is wrong, a citation is hallucinated, a tool is called with the wrong scope, an action is duplicated, or a human reviewer never sees the uncertain output. This project treats those failure modes as first-class concerns.

It is not a chatbot, not a RAG tutorial, and not a prompt wrapper. It is a stateful LangGraph-style workflow that takes a real document (a Swiss tender or a Swiss court decision), extracts a typed schema, validates it, retrieves grounding evidence, routes low-confidence fields to human review, prepares a downstream action, gates the action behind authorization and approval, and only then executes against a mock ERP or document API. Every run produces a trace, an audit log, and an eval score.

Two verticals share one engine:

- **Procurement** (flagship): SIMAP / OpenTender-style documents to bid draft and mock ERP submission.
- **Legal**: Swiss court decisions to grounded research packet with citation-checked retrieval.

## Status

Vertical 1 now runs a deterministic procurement path for TED sample `143002-2026`: PyMuPDF parsing/cleanup, a Pydantic notice schema, FakeProvider structured output, workflow states, evidence snippets, Postgres-backed run persistence, upload-backed run creation, human deadline correction, deterministic security scan, mock ERP action preparation/approval/execution with idempotency, evals over three TED samples, provider-vs-XML eval comparison, audit events, and a small LangGraph action wrapper. Gemini is wired as an opt-in provider behind the same interface; the default remains no-key `FakeProvider`. Auth, tenanting, real downstream writes, async workers, and public deployment are still out of scope.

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
docker compose up --build -d
docker compose exec backend alembic upgrade head
```

Then open:

- API health: `http://localhost:8000/health`
- UI: `http://localhost:5173`

No real model key is required. The default vertical uses `MODEL_PROVIDER=fake`; set `MODEL_PROVIDER=gemini` plus Vertex AI project/location settings when testing the opt-in Gemini adapter. Local Gemini smoke uses Google ADC; Docker remains no-key unless credentials are mounted outside git.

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
