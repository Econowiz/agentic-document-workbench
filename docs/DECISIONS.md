# Decisions

Architecture and tooling decisions, with the reasoning recorded at the time. New entries go on top.

## 2026-05-17: Gemini adapter uses Vertex AI in europe-west4 by default

The real Gemini adapter defaults to Vertex AI with `GEMINI_LOCATION=europe-west4`. AI Studio remains possible through configuration, but the portfolio default is Vertex because it fits the procurement data-sensitivity story and keeps model-region, project, and secret handling explicit.

FakeProvider remains the default for tests, CI, and no-key local demos. Gemini is opt-in through `MODEL_PROVIDER=gemini` plus Vertex project/location configuration.

## 2026-05-16 (session 11): Phase 0 = local Docker skeleton first; live deploy deferred; no auth

Phase 0 closes the remaining deployment decision as **local Docker Compose first**. A public live URL is deferred until the local API and UI demo work. Later deployment preference is Railway or Render for a fast portfolio link; Cloud Run remains the enterprise/GCP option if the Vertex AI story becomes central.

Demo auth is **none** for the MVP. The app uses static demo operator metadata in future audit events instead of login. User management does not prove the core workflow and would distract from parser, eval, review, and action reliability.

Phase 0 scope is intentionally a skeleton: FastAPI shell, Vite React shell, Docker Compose, health endpoint, sample run endpoint, FakeProvider default, and no extraction / LangGraph / Gemini / production parser implementation yet.

Why: this keeps the project runnable and reviewable without secrets, while preserving the vertical-first plan. Docker portability avoids premature deployment-specific choices before the product surface exists.

## 2026-05-16 (session 10): MVP uses one paid model provider — Gemini. FakeProvider for tests / no-key demos. No second paid vendor until justified

Provider strategy is one real model plus one always-available fake:

- **Primary real provider**: **Gemini** (Google). Single paid provider for the MVP. Drives all document-native extraction and enrichment work.
- **Always-available**: **FakeProvider** / rule-based provider. Default for tests, CI, and local demo runs that ship without a key. Returns deterministic stub responses that satisfy the same `ModelProvider` interface.
- **Deferred**: a second paid provider (Claude or OpenAI) may be added later, but only when there is a specific reason — a comparison eval, a portfolio/positioning argument, or a reviewer-portability story. Not for parity, not for hedging, not because the abstraction is there.

Why Gemini as the single MVP provider:

- Document-native pipeline matches the workload: multimodal PDF input, large context windows for full notice + dossier in one call, native JSON / structured-output mode, competitive cost per token for sustained extraction work.
- Single provider keeps the integration scope small while the schema, workflow, and evals are still being defined. Avoids the "model zoo" trap.
- Cost stays controlled — Gemini pricing is the cheapest of the three for the volume we expect during the eval-driven phase.
- The provider abstraction is still proven (FakeProvider is the second adapter), so adding a comparison vendor later is a single-file change, not a refactor.
- Eval surface improves: deterministic / rule-based first, then Gemini, before vendor-vs-vendor comparisons that risk becoming the project's centre of gravity.

Deferred (recorded so future-me doesn't relitigate):

- Specific Gemini model tier (Pro vs Flash, latest snapshot vs pinned) — choose at implementation time based on per-call latency and cost observed on real Tier-A samples.
- ~~Vertex AI (europe-west region) vs AI Studio API surface~~ — resolved 2026-05-17 as Vertex AI in `europe-west4` by default, with AI Studio still available through configuration.

What this supersedes: the brief's "Claude support is valuable for Swiss-market relevance, but OpenAI support is also acceptable" framing, and the earlier "Open decisions / Model provider for first adapter" entry below. Both treated Claude/OpenAI as the two-way choice. The actual workload fit and cost shape favour Gemini, and "first adapter" was the wrong frame — we want **one** real adapter for the MVP, not the first of many.

## 2026-05-16 (session 9): PDF parser = PyMuPDF + cleanup layer; Docling as Tier-B fallback

PyMuPDF is the workhorse parser. A small explicit cleanup layer (footer strip, HTML residue strip, URL re-join) follows the extraction step. Docling is wired in later only as a fallback for scanned dossiers and complex BoM tables expected in Tier B.

Why: bake-off on the 5 Tier-A TED PDFs (see `PARSER_BAKEOFF.md`) showed PyMuPDF and pdfplumber are functionally equivalent on field fidelity (5/5 buyer, 5/5 CPV, 7/7 lots, 1.00 title score) but PyMuPDF is ~20× faster warm and pulls only its own self-contained C wheel. Docling cleans page-footer noise and re-joins URLs from PDF link annotations but pulls ~1.2 GB of PyTorch + OpenCV + transformers and is ~10–20× slower per page; that cost is only worth paying when the input is scanned or carries the complex table structure we expect in SIMAP dossiers. pdfplumber matches PyMuPDF on quality but is slower and heavier — no reason to prefer it.

## 2026-05-16: Vertical-first, procurement is the anchor

Build the procurement vertical end to end before extracting shared primitives. Legal vertical follows once the same patterns appear twice. No generic framework first.

Why: the brief is explicit about "specific first, abstraction second". Premature abstraction would produce a plausible-looking framework with no real users and no real failures. The strongest proof is surviving real documents, which only emerges from one deep implementation.

## 2026-05-16: Single repo, two domain packs

One repository with `backend/app/domains/procurement/` and `backend/app/domains/legal/` sharing `backend/app/core/`. Separate case-study docs and demo paths per domain.

Why: shared workflow lifecycle, audit, evals, observability, and security primitives. Two repos would duplicate operational scaffolding and obscure the framework-reuse story used in enterprise document automation systems.

## 2026-05-16: Python 3.12 + FastAPI + LangGraph + Pydantic v2

Backend stack locked.

Why: LangGraph is the natural fit for stateful agentic workflows. FastAPI + Pydantic v2 is the boring, well-typed choice and pairs naturally with LangGraph node signatures. Python 3.12 for modern typing and performance defaults.

## 2026-05-16: Postgres + pgvector for retrieval

Use Postgres for runs, documents, audit events, checkpoints, evals, and embeddings. No dedicated vector database in the initial build.

Why: keeps relational records, embeddings, audit-linked chunks, and workflow checkpoints in one service. Reduces local-demo complexity, matches founding-engineer preference for operational simplicity, and is straightforward to demonstrate. A dedicated vector store can be added later if hybrid search, filtering, or latency requirements justify it.

## 2026-05-16: Langfuse for observability

Use optional Langfuse export for traces and scores. Self-hostable, EU cloud region available, open source. The no-key demo keeps local trace/audit output and uses a no-op observer unless Langfuse is explicitly enabled.

Why: SCAIT lists Langfuse explicitly. Data-sensitivity argument is real for procurement and legal documents, so self-hosting is a credible interview point. LangSmith is fine in market terms but loses on data-region control. The interview framing is "I chose deliberately based on data sensitivity and deployment constraints," not "Langfuse is always better."

## 2026-05-16: Provider abstraction, no hardcoded vendor

Implement a `ModelProvider` interface in `backend/app/core/`. The MVP ships two adapters: `FakeProvider` (always available, default for tests / CI / no-key demos) and `GeminiProvider` (single paid provider — see session-10 entry above for the rationale). Secrets via environment variables, never source.

Why: portability of the demo (reviewer can run end-to-end against `FakeProvider` with no API keys), interview signal that the abstraction is real (proven by two adapters from day one), and matches the brief's "tools as deliberate choices" framing.

## Open decisions (to resolve before Phase 0 closes)

- ~~**PDF parser**: pdfplumber vs PyMuPDF vs Docling.~~ **Resolved 2026-05-16**: PyMuPDF + cleanup layer; Docling as Tier-B fallback. See entry above and `PARSER_BAKEOFF.md`.
- ~~**Initial deployment target**: Cloud Run vs Railway vs Render vs Fly.io vs deferred.~~ **Resolved 2026-05-16**: local Docker Compose first; live deploy deferred until local API + UI work.
- **Frontend scaffolding**: Vite + React + TS is the working choice over Next.js, since the app is a console with no SSR/SEO needs. Confirm during Phase 0.
- ~~**Model provider for first adapter**: Claude vs OpenAI.~~ **Resolved 2026-05-16**: Gemini as the single paid provider for the MVP; FakeProvider always available; second paid provider deferred until justified. See entry above.
- ~~**Auth for the demo**: none vs a single hardcoded operator.~~ **Resolved 2026-05-16**: no auth for MVP; static demo operator metadata.
