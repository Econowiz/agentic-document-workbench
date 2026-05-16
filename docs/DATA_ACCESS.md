# Data Access Findings

Phase -1 investigation of Swiss procurement data sources. Last updated: 2026-05-16 (session 5).

## Summary

Four real surfaces, very different access models. The combination resolves the brief's "ground truth" risk: notice-level PDFs and structured ground truth are both free and Swiss-only; full Ausschreibungsunterlagen dossiers (line items, BoM) remain gated but only needed for a small Tier-B subset.

| Source | What it gives | Access | Coverage | Tier |
|---|---|---|---|---|
| **TED (Tenders Electronic Daily)** | Swiss notice PDFs + eForms XML, direct URL download | Public, no auth, REST API at `api.ted.europa.eu/v3/notices/search` | 10,824+ active Swiss-located notices; all WTO-threshold tenders | **Tier A input + cross-validation** |
| **archiv.simap.ch REST API** | Full structured tender notices as JSON | Public, no auth, OpenAPI/Swagger documented | Pre-1 July 2024 | **Tier A ground truth** |
| **simap.ch (live platform)** | Active Ausschreibungsunterlagen (full dossiers, line items) | Tenderer account + organisation + per-tender "Interesse bekunden" | Active tenders only; closed tenders retire docs | **Tier B (1–2 samples, gated)** |
| **OCDS / OpenTender Switzerland** | OCDS-shaped JSON, bulk download | Public bulk download (~7 MB/year, 74 MB all-time) | Jan 2006 – Nov 2023 | Optional secondary |

Important boundary: **TED notice PDFs are not the same as full tender dossiers**. They are the published OJ-S notices (typically 5–30 pages of structured eForms content) — excellent for notice-level extraction and evals, insufficient for bill-of-material / line-item extraction. That's the explicit reason for keeping a small Tier-B set on the SIMAP side.

## 1. TED — Tenders Electronic Daily (primary Tier-A source)

Search UI: https://ted.europa.eu/en/search/result?place-of-performance=CHE&search-scope=ACTIVE
Spec: https://docs.ted.europa.eu/home/index.html
API: `https://api.ted.europa.eu/v3/notices/search` (POST, JSON, eForms field vocabulary)

Direct URL patterns confirmed live (2026-05-16):

| Pattern | Status | Content-Type | Size example | Use |
|---|---|---|---|---|
| `/en/notice/{publication-number}/pdf` | 200 | `application/pdf` | ~127 KB | **Tier-A parser bake-off input** |
| `/en/notice/{publication-number}/xml` | 200 | `application/xml` | ~20 KB | **Tier-A ground truth** (eForms structured) |
| `/en/notice/{publication-number}/html` | 200 | `text/html` | ~35 KB | Human-readable cross-check |
| `/en/notice/{publication-number}` | 404 | — | — | Base URL doesn't exist; always specify format |

Filters available in the search UI (10,824 results for `place-of-performance=CHE&search-scope=ACTIVE` on 2026-05-16):

- By scope: ACTIVE (open competitions) / Result (awarded) / Planning.
- By nature of contract: Services (3,820) / Supplies (1,999) / Works (5,009).
- By CPV taxonomy (Construction, Tech, Materials, etc.).
- By procedure type: Open (10,512) / Restricted (197) / Other.

Sample notices spot-checked: 334406-2026 (food products, Kantonspolizei Zürich, Supplies, Open), 334462-2026 (peripheral equipment, Primarschule Greifensee, Supplies, Restricted), 334405-2026 (Building construction work, BAV 80965, BKP 358 Gastroeinrichtungen).

Coverage caveat: TED only carries Swiss tenders **above WTO thresholds** (federal/cantonal/utility procurement at significant value). Below-threshold cantonal/municipal tenders won't appear. For the procurement-vertical demo this is actually fine — WTO-scale tenders are exactly the high-value workflow segment the project targets.

## 2. archiv.simap.ch REST API (Tier-A ground truth, alternative)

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

Empirical field coverage across 136 OB01 notices (56 WORKS / 50 SERVICES / 30 SUPPLIES): see [`data/analysis/notice_field_coverage.md`](../data/analysis/notice_field_coverage.md). 22 fields hit 100% coverage; schema regularity is high.

### Document URLs in the notice JSON

The schema has an `OB{NN}.COND.DOC.LOC.SIMAP` field (and a sibling `.ADDRESS` field for off-platform delivery). Both are present in the schema; both are unused in practice.

**Probe result (2026-05-16)**: across 50 randomly sampled OB01 WORKS notices drawn from 6 different result pages of the 69,464 archived OB01 WORKS notices, `DOC.SIMAP` was populated in **0 / 50** notices and `DOC.ADDRESS` in **0 / 50**. The archive's own web UI is also a JS SPA with no static PDF links, and no document-retrieval endpoint exists in the OpenAPI spec.

**Conclusion**: the archive API never exposes PDF download URLs. The "SIMAP" field is a slot for the rare case where the buyer specifies an alternative URL; SIMAP's actual document distribution channel is the SIMAP UI itself, which requires login.

## 3. simap.ch live platform (post-1 July 2024)

URL pattern for a notice detail page: `https://www.simap.ch/{de|fr|it|en}/project-detail/{projectUUID}`. Past publications of the same project use `…/{projectUUID}/{publicationUUID}/past`.

The detail page renders rich structured content (same shape as the archive: subject, conditions, eligibility criteria with proof requirements, dates, CPV vocabulary, contracting authority, etc.) via a JS SPA. Server-side HTML is an empty shell, so headless scraping requires Playwright / JS rendering.

### Access tiers on the live platform

Three states confirmed live (2026-05-16):

1. **Unauthenticated**: notice metadata visible; Unterlagen section shows "To download documents, you must register as a company and log in" + an "Organisation anfragen oder erstellen" button.
2. **Authenticated + joined to an organisation** (no UID/DUNS yet, 6-month grace period): notice metadata fully visible; Unterlagen section shows "Melden Sie Ihr Interesse an, um Zugang zu allen Dokumenten zu erhalten" + an "Interesse bekunden" button. Clicking it (per tender) unlocks document download and signals interest to the buyer.
3. **Document discovery on closed tenders**: the Zuschlag (award) publication's Unterlagen section is always "Keine Angabe". Navigating to the original Ausschreibung publication via `/{projectUUID}/{publicationUUID}/past` shows the notice content but with **no Interesse bekunden / download UI** — confirmed on #25668 (Bahyse Installations CV) and #31903 (Bärenmatt Schulhaus Fenster).

**Operational conclusion**: full dossiers are reachable only on **active** tenders, and only after declaring interest. Closed-tender dossiers are documentation-retired on the new platform.

### UID / DUNS requirement (natural-person constraint)

To download dossiers, a SIMAP user must belong to an "Organisation". Joining an organisation is straightforward, but completing the registration requires a Swiss **UID** (Unternehmens-Identifikationsnummer) or international DUNS number. A natural person (no registered business) cannot supply these. SIMAP allows a 6-month grace window after organisation creation before deactivating the profile — natural-person access is time-bounded and unsuitable as a durable public-demo dependency.

This is the structural reason we use TED for Tier A and limit SIMAP to 1–2 deliberate Tier-B samples.

## 4. OCDS / OpenTender Switzerland (optional secondary)

- OCP Data Registry page: https://data.open-contracting.org/en/publication/91
- Source: opentender.eu/ch ingest from SIMAP.
- Bulk JSON/JSONL/CSV/Excel downloads, January 2006 – November 2023, OCID prefix `ocds-70d2nz`. ~7 MB per year compressed, 74 MB all-time.
- No live API. Useful only as a secondary cross-validation source where notice IDs overlap with the archive API window. Likely unused in the MVP.

## Sources ruled out

- **Closed SIMAP tenders for dossier access**: documents are retired once the Zuschlag is published; the Ausschreibung sub-publication still renders but without download UI.
- **Cantonal procurement portals (ZH, AG, SZ, SG, …)**: all explicitly route to simap.ch for publications. The cantonal sites are navigation portals, not separate distribution channels. Confirmed against zh.ch on 2026-05-16.
- **Stadt Zürich Hochbau "DA Hochbau"**: separate application, also gated. Openly hosts only templates (Wegleitungen, Mustervorlagen), not real bid dossiers.

## Implications for the project

1. **Tier-A pipeline is unblocked end-to-end**: TED Swiss notice PDF → parser bake-off → field extraction → cross-validated against TED eForms XML and/or archive API JSON for the same notice. No login, no buyer footprint, fully Swiss, redistributable as public EU OJ-S records.
2. **Tier-B remains the focused gold subset**: 1–2 active SIMAP Ausschreibungsunterlagen with per-tender consent before each Interesse bekunden. Used for line-item / BoM extraction work the brief calls out.
3. **NPK/BKP/CPV code matching** remains a credible domain differentiator with public reference data via the archive API's code-lookup endpoints.
4. **TED notice PDFs are deliberately not full dossiers**. Schema work for Tier B (line items, quantities, units, estimated value, lot details) waits on the SIMAP samples, exactly as `SCHEMA_DRAFT.md` already plans.

## Operational rules

- **Per-tender consent for Interesse bekunden on SIMAP**. No bulk declarations. Each click is preceded by an explicit approval.
- **Per-file consent for downloads** of SIMAP dossiers; files land in `data/samples/` (gitignored).
- **TED PDFs**: also gitignored by default. Repo stores only source URLs, retrieval dates, and curated text excerpts in `data/samples/INDEX.md`. A future downloader script in `scripts/fetch_ted_samples.py` lets reviewers reproduce the sample set from the URL list.
- **No redistribution of SIMAP Ausschreibungsunterlagen** — buyer-published documents with implicit terms of use; reference by SIMAP project ID only.
