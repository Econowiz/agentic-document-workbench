# Agentic Document-to-Action Workbench

A portfolio-grade operator console for turning messy procurement documents into validated, observable, auditable AI workflows with human approval, evals, and safe tool execution.

## Thesis

Most "AI for documents" demos stop at extraction. Real workflows fail somewhere between the parse and the downstream write: a field is wrong, a citation is hallucinated, a tool is called with the wrong scope, an action is duplicated, or a human reviewer never sees the uncertain output. This project treats those failure modes as first-class concerns.

It is not a chatbot, not a RAG tutorial, and not a prompt wrapper. It is a stateful LangGraph-style workflow that takes a real document (a Swiss tender or a Swiss court decision), extracts a typed schema, validates it, retrieves grounding evidence, routes low-confidence fields to human review, prepares a downstream action, gates the action behind authorization and approval, and only then executes against a mock ERP or document API. Every run produces a trace, an audit log, and an eval score.

The system is designed for two verticals on one engine:

- **Procurement** (implemented flagship): SIMAP / OpenTender-style notices to reviewed mock ERP action.
- **Legal** (implemented narrow vertical): Swiss court decision to grounded research packet with citation-checked precedents.

## Screenshots

![Procurement tender queue](docs/assets/procurement/01-workbench-overview.png)

![Legal case search](docs/assets/legal/01-case-search.png)

## Status

Vertical 1 is a reviewer-ready procurement MVP. The default demo is no-key and deterministic: start from a tender queue, open the three-lot Swissgrid notice, inspect supplier catalogue matches, review positions, choose `Place bid` or `Pass`, prepare a bid packet, submit it for approval, send the idempotent mock ERP handoff, inspect the audit trail, and view evals over three TED samples.

Vertical 2 is a narrower legal intelligence proof: switch the workbench to Legal, start from `Case Search`, open an OpenCaseLaw-style Swiss Federal Supreme Court decision, read the Regeste-led case view, inspect grounded citations and related precedents, copy a formatted citation, prepare the research packet, inspect legal audit events, and view a small real retrieval eval over a committed Swiss case-law mini-corpus.

Gemini is wired as an opt-in Vertex AI provider behind the same interface and has a local smoke path. Langfuse tracing is also optional behind environment variables. The public demo, Docker path, and CI stay on `FakeProvider` and local trace/audit output. Auth, tenanting, real downstream writes, async workers, full legal corpus ingestion, and public deployment are intentionally deferred.

## What this project proves

- Stateful agentic workflow orchestration with retries, branches, and human-in-the-loop.
- Unstructured documents to typed schemas with field-level evidence.
- Reliable tool and API calls behind authorization gates and idempotency keys.
- Procurement supplier/product matching with explainable deterministic scores.
- Evals as a product feature, not an afterthought, with procurement extraction and legal retrieval gates.
- Observability and traceability per run, with optional Langfuse export.
- Security boundaries against prompt injection inside uploaded documents.

## Portfolio Walkthrough

- Case study: [`docs/PROCUREMENT_CASE_STUDY.md`](docs/PROCUREMENT_CASE_STUDY.md)
- Legal case study: [`docs/LEGAL_CASE_STUDY.md`](docs/LEGAL_CASE_STUDY.md)
- Two-minute demo script: [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- Evals and optional Gemini smoke: [`docs/EVALS.md`](docs/EVALS.md)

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
