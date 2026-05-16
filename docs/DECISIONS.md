# Decisions

Architecture and tooling decisions, with the reasoning recorded at the time. New entries go on top.

## 2026-05-16 (session 9): PDF parser = PyMuPDF + cleanup layer; Docling as Tier-B fallback

PyMuPDF is the workhorse parser. A small explicit cleanup layer (footer strip, HTML residue strip, URL re-join) follows the extraction step. Docling is wired in later only as a fallback for scanned dossiers and complex BoM tables expected in Tier B.

Why: bake-off on the 5 Tier-A TED PDFs (see `PARSER_BAKEOFF.md`) showed PyMuPDF and pdfplumber are functionally equivalent on field fidelity (5/5 buyer, 5/5 CPV, 7/7 lots, 1.00 title score) but PyMuPDF is ~20× faster warm and pulls only its own self-contained C wheel. Docling cleans page-footer noise and re-joins URLs from PDF link annotations but pulls ~1.2 GB of PyTorch + OpenCV + transformers and is ~10–20× slower per page; that cost is only worth paying when the input is scanned or carries the complex table structure we expect in SIMAP dossiers. pdfplumber matches PyMuPDF on quality but is slower and heavier — no reason to prefer it.

## 2026-05-16: Vertical-first, procurement is the anchor

Build the procurement vertical end to end before extracting shared primitives. Legal vertical follows once the same patterns appear twice. No generic framework first.

Why: the brief is explicit about "specific first, abstraction second". Premature abstraction would produce a plausible-looking framework with no real users and no real failures. The hiring signal is "survives real documents", which only emerges from one deep implementation.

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

Use Langfuse for traces and scores. Self-hostable, EU cloud region available, open source.

Why: SCAIT lists Langfuse explicitly. Data-sensitivity argument is real for procurement and legal documents, so self-hosting is a credible interview point. LangSmith is fine in market terms but loses on data-region control. The interview framing is "I chose deliberately based on data sensitivity and deployment constraints," not "Langfuse is always better."

## 2026-05-16: Provider abstraction, no hardcoded vendor

Implement a `ModelProvider` interface in `backend/app/core/`. Ship at least one working adapter (Claude or OpenAI). Secrets via environment variables, never source.

Why: portability of the demo (reviewer may not have an Anthropic key), interview signal, and matches the brief's "tools as deliberate choices" framing.

## Open decisions (to resolve before Phase 0 closes)

- ~~**PDF parser**: pdfplumber vs PyMuPDF vs Docling.~~ **Resolved 2026-05-16**: PyMuPDF + cleanup layer; Docling as Tier-B fallback. See entry above and `PARSER_BAKEOFF.md`.
- **Initial deployment target**: Cloud Run vs Railway vs Render vs Fly.io vs deferred. Decide before Docker Compose is finalized.
- **Frontend scaffolding**: Vite + React + TS is the working choice over Next.js, since the app is a console with no SSR/SEO needs. Confirm during Phase 0.
- **Model provider for first adapter**: Claude vs OpenAI. Claude has Swiss-market relevance, OpenAI is the more universal reviewer experience.
- **Auth for the demo**: none vs a single hardcoded operator. Probably none; revisit if multi-reviewer flows are added.
