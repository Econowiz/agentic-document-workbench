# Data Access Findings

Phase -1 investigation of Swiss procurement data sources. Last updated: 2026-05-16.

## Summary

There are three real data surfaces, with very different access models. The mix below resolves the "ground truth" risk the brief flagged: we have abundant structured tender content via a public API, partial OCDS structured records for cross-validation, and PDFs reachable behind a free tenderer account.

| Source | What it gives | Access | Coverage |
|---|---|---|---|
| **archiv.simap.ch REST API** | Full structured tender notices as JSON | Public, no auth, OpenAPI/Swagger documented | Pre-1 July 2024 |
| **simap.ch (live platform)** | Active tender pages with full Ausschreibungsunterlagen (PDFs) | Tenderer account required to download PDFs; notice metadata is public via the SPA | From 1 July 2024 onwards |
| **OCDS / OpenTender Switzerland** | OCDS-shaped JSON, bulk download | Public bulk download (~7 MB/year, 74 MB all-time) | Jan 2006 – Nov 2023 |

## 1. archiv.simap.ch REST API (primary discovery)

Swagger UI: https://archiv.simap.ch/api/doc/swagger-ui/index.html
Spec: https://archiv.simap.ch/api/v3/api-docs

Endpoints:

- `POST /search` — search archived notices by keywords, dates, contract type (`SUPPLIES`/`SERVICES`/`WORKS`/`CONTEST`), procedure type (`OPEN`/`RESTRICTED`/`OTHER`), CPV codes (`cpv_ob`), BKP codes (`bkp_ob`), authority type, canton, city, notice number, project ID. Returns a list of `NoticesSearchDto` (project ID, dates, type, description, authority, location, CPV/BKP, lots).
- `GET /detail?meldungsnummer={id}` — full structured notice as JSON or XML.
- `GET /cpv/search`, `GET /cpv/searchByParent` — CPV (Common Procurement Vocabulary) code lookup with hierarchy.
- `GET /npk/search`, `GET /npk/searchByParent` — NPK (Norm-Positionen-Katalog) Swiss construction position catalog lookup.
- `GET /bkp/search`, `GET /bkp/searchByParent` — BKP (Baukostenplan) Swiss building-cost-plan code lookup.

NPK and BKP are Swiss-construction-specific structured vocabularies. They are exactly the kind of domain-grounded matching that distinguishes this project from a generic "chat with PDF" demo.

### What a notice contains

Verified on notice 1293511 (SBB Re460 brake-computer replacement, SUPPLIES, OPEN procedure, 2023):

- `AUTHORITY.AUTH.CONTACT` (name, address, contact person, phone, email, URL).
- `AUTHORITY.AUTH.DOC` (separate address for document distribution).
- `AUTHORITY.AUTH.TYPE` (`UTILITY` / `FEDERATION` etc., activity sector e.g. `RAILWAY_SERVICES`).
- `OB.PROC` (procedure code), `OB.WTO` (WTO/GPA flag).
- Publication date, language.
- `OB00.CONTRACT.OB00.CONT.OBJ`: contract type, name, reference, CPV code list, free-text description, location.
- `OB00.CONT.COND`: variants/partials allowed, deadline range, remarks.
- `OB00.CONDITIONS`: general conditions, financial guarantees, payment, additional costs, legal forms, subcontracting rules, technical conditions, proof requirements (eligibility criteria with associated evidence), award criteria, document availability windows, links back to simap.
- Lots and their per-lot CPV/BKP/NPK codes (where present).

This is rich enough to be the entire structured target schema. The brief's candidate schema fields (`tender_id`, `title`, `buyer`, `publication_date`, `submission_deadline`, `cpv_codes`, `lots`, `line_items`, `quantity`, `unit`, `estimated_value`, `currency`, `requirements`) all map to fields in this response, with one gap: `line_items` and `quantity`/`unit` at line-item granularity live in the attached Ausschreibungsunterlagen PDFs, not in the published notice.

### Document URLs in the notice JSON

The schema has an `OB{NN}.COND.DOC.LOC.SIMAP` field (and a sibling `.ADDRESS` field for off-platform delivery). Both are present in the schema; both are unused in practice.

**Probe result (2026-05-16)**: across 50 randomly sampled OB01 WORKS notices (Ausschreibung, construction works) drawn from 6 different result pages of the 69,464 archived OB01 WORKS notices, `DOC.SIMAP` was populated in **0 / 50** notices and `DOC.ADDRESS` in **0 / 50**. The archive's own web UI is also a JS SPA with no static PDF links, and no document-retrieval endpoint exists in the OpenAPI spec.

**Conclusion**: the archive API never exposes PDF download URLs. The "SIMAP" field is a slot for the rare case where the buyer specifies an alternative URL; SIMAP's actual document distribution channel is the SIMAP UI itself, which requires a tenderer login.

## 2. simap.ch live platform (post-1 July 2024)

- URL pattern for a notice detail page: `https://www.simap.ch/{de|fr|it|en}/project-detail/{uuid}`.
- The detail page renders rich structured content (same shape as the archive: subject, conditions, eligibility criteria with proof requirements, dates, CPV vocabulary, contracting authority, etc.) via a JS SPA. Server-side HTML is an empty shell, so headless scraping requires Playwright/JS rendering.
- Sample search result extracted on 2026-05-16 (15 active tenders from the default search): 11 construction, 4 services, 0 supplies. Cantons across CH (VD, GE, ZH, AG, NW, SO). Languages DE and FR present. Two were "Award" / "Correction" status; the rest open "Invitation to tender".
- **PDF Ausschreibungsunterlagen require login**: the public notice page states "To download documents, you must be registered as a user and logged in." Registration as a tenderer is free.

## 3. OCDS / OpenTender Switzerland

- OCP Data Registry page: https://data.open-contracting.org/en/publication/91
- Source: opentender.eu/ch ingest from SIMAP.
- Bulk JSON/JSONL/CSV/Excel downloads, January 2006 - November 2023, OCID prefix `ocds-70d2nz`. ~7 MB per year compressed, 74 MB all-time.
- No live API. Useful as a secondary cross-validation source when notice IDs overlap with the archive API window.

## Implications for the project

1. **PDF parsing remains the central technical challenge**, but the comparison target for evaluation can now come from the archive API instead of hand-curated gold labels for the notice-level schema. We get thousands of (notice_id → structured_fields) pairs for free.
2. **Two-tier extraction story** emerges naturally:
   - Tier A: notice-level fields (deadlines, authority, conditions, criteria, CPV) → evaluated against archive API JSON. Easy ground truth.
   - Tier B: line-item / BoM extraction from the Ausschreibungsunterlagen → curated gold subset required, as the brief anticipated.
3. **NPK/BKP/CPV code matching** is a credible domain task with public reference data and clear correctness criteria. Strong fit for the procurement vertical's differentiator.
4. **PDF source decision (resolved 2026-05-16)**: Franck registers a free SIMAP tenderer account and downloads 3-5 current Ausschreibungsunterlagen for the parser bake-off and Tier-B gold labels. PDFs stay local (already `.gitignore`'d); the repo references them by SIMAP project ID only. The archive-PDFs-without-account route is closed — the probe confirmed the archive API never carries PDF URLs.
