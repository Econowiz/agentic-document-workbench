# Phase -1 Preflight Checklist

The brief requires these items to be settled before any scaffolding begins. This file tracks them. Move items to `DECISIONS.md` once locked.

## 1. Collect 3-5 real procurement documents

Goal: a small but realistic sample set the parser bake-off and first schema draft both depend on. Without this, every downstream choice is theoretical.

See `DATA_ACCESS.md` for the full source landscape. Short version: notice-level structured data is free and abundant via `archiv.simap.ch`'s REST API; PDF Ausschreibungsunterlagen on the live platform require a free tenderer account; the OCDS bulk dump is a secondary cross-check (2006-2023).

Sources to try, in order:

1. **archiv.simap.ch API probe**: search WORKS notices and inspect `OB00.COND.DOC.LOC.OB00.COND.DOC.SIMAP` to see whether the linked PDFs are publicly downloadable. If yes, use that channel and skip account creation.
2. **simap.ch live platform**: if the archive probe doesn't yield usable PDFs, Franck registers a free tenderer account and downloads 3-5 currently-active Ausschreibungsunterlagen by hand. Aim for variety: 1-2 construction, 1 IT/services, 1 supplies, with DE/FR (and IT if available) language mix.
3. **OpenTender bulk download**: only as a secondary cross-validation surface for notices that also appear in the archive.

For each document captured, record in `data/samples/INDEX.md`:

- filename, source URL or SIMAP project ID, retrieval date.
- language(s).
- page count and approximate file size.
- layout class (text-native PDF vs scanned vs mixed).
- presence of tables, lots, line items.
- archive API notice ID if available (for partial ground truth on the notice-level fields).

Do not commit copyrighted material the source forbids redistributing. PDFs are gitignored by default; reference them by SIMAP project ID and store the actual files locally.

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

## 4. Parser bake-off

Run pdfplumber, PyMuPDF, and Docling on the same 3-5 documents. For each parser, score:

- Text fidelity (visual spot-check against the PDF).
- Table extraction quality.
- Reading order on multi-column pages.
- Speed (wall-clock per document).
- Dependency weight (install size, native deps).
- Failure modes (silent omissions, garbled text, crashes).

Output: a comparison table in `docs/PARSER_BAKEOFF.md`, then a locked choice in `DECISIONS.md`.

## 5. Lock deployment target

Decide between Cloud Run, Railway, Render, Fly.io, or explicitly defer with a written reason. The choice affects Dockerfile shape, secret handling, and how `docker-compose.yml` mirrors production.

## 6. Lock model provider for first adapter

Claude or OpenAI. Either is fine; the interface matters more than the choice. Record the reasoning in `DECISIONS.md`.

## Exit criteria

Phase -1 is complete when:

- `data/samples/` contains 3-5 real or representative procurement documents (or URLs + excerpts if redistribution is restricted).
- `data/samples/INSPECTION.md` exists.
- `docs/SCHEMA_DRAFT.md` exists and references specific samples.
- `docs/PARSER_BAKEOFF.md` exists and a parser is locked in `DECISIONS.md`.
- Deployment target and first model provider are locked in `DECISIONS.md`.

Only then start Phase 0 (skeleton).
