# Phase -1 Preflight Checklist

The brief requires these items to be settled before any scaffolding begins. This file tracks them. Move items to `DECISIONS.md` once locked.

## 1. Collect sample documents — Tier A first, Tier B deferred

Goal: a realistic sample set the parser bake-off and first schema draft both depend on. Two tiers, two sources (see `DATA_ACCESS.md` for the full source landscape and why we ruled out alternatives):

### Tier A — notice-level PDFs (unblocked, no friction)

- **Source**: TED notice PDFs, Swiss-buyer filter. Direct URL `https://ted.europa.eu/en/notice/{publication-number}/pdf`. No auth, no JS, no buyer footprint.
- **Target**: 5–10 PDFs stratified across Works / Services / Supplies, DE / FR / IT, cantonal / federal / utility buyers, single-lot / multi-lot.
- **Ground truth**: for the same publication number, fetch the eForms XML (`/xml`) and where the notice has a corresponding `simap_id`, the archive API JSON.
- **Redistribution**: TED notices are public EU OJ-S records, but we still keep PDFs gitignored to avoid repo bloat. Record URLs and retrieval dates in `data/samples/INDEX.md`; reviewers reproduce via the downloader script (see §1c).

### Tier B — full Ausschreibungsunterlagen dossiers (deferred, gated)

- **Source**: 1–2 active SIMAP tenders, picked deliberately. Requires per-tender "Interesse bekunden" click and per-file download approval.
- **Purpose**: line-item / BoM extraction work the brief calls out — TED notices do not carry this depth.
- **Timing**: only after the Tier-A workflow runs end-to-end. Avoid the buyer footprint until the pipeline actually needs deeper data.

### 1c. Future downloader script

Write `scripts/fetch_ted_samples.py` that reads a curated list of TED publication numbers from `data/samples/INDEX.md` and downloads `{pdf, xml}` for each. Lets reviewers reproduce the sample set from URLs without redistributing PDFs.

### Sample metadata to record in `data/samples/INDEX.md`

- TED publication number (or SIMAP project ID for Tier-B entries).
- Source URL and retrieval date.
- Language(s).
- Page count and approximate file size.
- Layout class (text-native vs scanned vs mixed).
- Presence of tables, lots, line items.
- For Tier A: linked archive-API notice ID where one exists, for ground-truth cross-validation.

## 2. Manual inspection notes

Open each document and answer:

- What fields are reliably present across documents?
- What fields are formatted inconsistently?
- Which fields would a human reviewer most want to verify?
- What's the worst layout failure mode (multi-column, footnotes, embedded scans)?

Output: a one-page summary in `data/samples/INSPECTION.md`. This becomes the input to the first schema draft.

## 3. Draft initial procurement schema

Write the first Pydantic v2 schema in `docs/SCHEMA_DRAFT.md` (text form, before code). Anchor every field in something observed in the samples. Mark fields as `required`, `optional`, or `derived`. Note the evidence source for each.

Do not copy the schema sketch from the brief verbatim. The brief lists candidate fields; the real schema must match real documents.

## 4. Parser bake-off ✓ done

Ran pdfplumber 0.11.9, PyMuPDF 1.27.2, and Docling 2.93.0 on the 5 Tier-A TED PDFs using the eForms XML as the comparison oracle. Results in `docs/PARSER_BAKEOFF.md`; decision recorded in `DECISIONS.md` (PyMuPDF + cleanup layer as workhorse; Docling deferred to Tier-B fallback).

## 5. Lock deployment target ✓ done

Resolved as local Docker Compose first. Live deployment is deferred until the local API + UI demo works. Later preference is Railway/Render for portfolio speed, or Cloud Run if the Vertex/GCP data-sensitivity story becomes central. Decision and rationale in `DECISIONS.md` (session-11 entry).

## 6. Lock model provider for first adapter ✓ done

MVP ships two adapters: `FakeProvider` (default for tests / CI / no-key demos) and `GeminiProvider` (single paid provider). No second paid provider until a specific reason justifies it. Decision and rationale in `DECISIONS.md` (session-10 entry).

## Exit criteria

Phase -1 is complete when:

- `data/samples/INDEX.md` lists 5–10 Tier-A TED Swiss-notice samples (URLs + metadata; PDFs stored locally, gitignored).
- `data/samples/INSPECTION.md` exists with manual inspection notes on Tier-A samples.
- `docs/SCHEMA_DRAFT.md` references specific TED publication numbers (current draft is grounded in archive-API JSON; refresh once Tier-A PDFs are inspected).
- `docs/PARSER_BAKEOFF.md` exists and a parser is locked in `DECISIONS.md`.
- Deployment target and first model provider are locked in `DECISIONS.md`.
- `scripts/fetch_ted_samples.py` exists so reviewers can reproduce the sample set without redistribution.

Tier B (1–2 SIMAP Ausschreibungsunterlagen with per-tender consent) is **not** a Phase -1 exit criterion — it is a Phase-1/2 task triggered only once the Tier-A workflow runs.

Phase -1 is complete. Phase 0 local skeleton began after these decisions were locked.
