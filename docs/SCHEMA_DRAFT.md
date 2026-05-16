# Procurement schema draft (Tier A)

Status: **first draft**, derived from real archive notices. Not yet implemented as Pydantic. Last updated: 2026-05-16.

Two tiers, per the data-access finding in `DATA_ACCESS.md`:

- **Tier A** (this document): notice-level fields. Source of truth = `archiv.simap.ch` `GET /detail` JSON. Eval set ≈ thousands of notices for free.
- **Tier B** (deferred): line-item / BoM fields extracted from the attached Ausschreibungsunterlagen PDFs. Source of truth = curated gold subset. Drafted once Franck has provided sample PDFs.

## How this draft was produced

- Sample: 136 OB01 (Ausschreibung) notices stratified across contract types: 56 WORKS, 50 SERVICES, 30 SUPPLIES, randomly selected across 8 result pages of the date-desc archive query.
- For each notice, the full `/detail` JSON was flattened, paths were normalized (the API echoes section prefixes like `OB01.OB01.SPEC.OB01...`), and field-population rates were computed per contract type.
- Full raw report: [`data/analysis/notice_field_coverage.md`](../data/analysis/notice_field_coverage.md).

Field decisions below are anchored to that report, not to the brief's candidate field list.

## Modelling principles

1. **One Pydantic model per logical entity** (Notice, Authority, Address, ContractObject, Conditions, EligibilityCriterion, AwardCriterion, Lot). Not one flat blob.
2. **Required vs optional decided by observed coverage**: ≥95% across all three contract types → required; 50-95% → optional; <50% → optional with explicit `None` default and a comment recording the type asymmetry.
3. **Normalize at the boundary**: dates parsed to `datetime.date` (Swiss `DD.MM.YYYY`), enumerations parsed to Python enums (`OPEN`/`RESTRICTED`/`OTHER`, `WORKS`/`SERVICES`/`SUPPLIES`/`CONTEST`, `FEDERATION`/`CANTON`/`MUNICIPALITY`/`UTILITY`/etc.), CPV/BKP codes parsed to typed strings with hierarchy lookups deferred to a service layer.
4. **Multilingual text fields stay as strings** with a `language: ISO-639-1` tag derived from the notice `LANG` field. No translation at parse time.
5. **Free-text legal/condition paragraphs are preserved verbatim** (`COND.GENERAL.CONDITIONS`, `COND.PAYMENT`, `INFO.LEGAL`, `COND.QUESTIONS`). These carry the heuristics human reviewers actually scan; lossy summarization at this layer would hide problems.
6. **Evidence reference per field**: every extracted field carries `evidence_ref: SourcePath` pointing back to the JSON path it was derived from (or, for Tier B, the PDF page + bbox).

## Required (≥95% coverage in all three contract types)

| Schema field | Source path (normalized) | Notes |
|---|---|---|
| `notice_id` | `ID` | Integer (Meldungsnummer). Primary key. |
| `language` | `LANG` | Enum DE/FR/IT/EN. |
| `version` | `VERSION` | API record version (e.g. `3.1`). Useful for migration tracking. |
| `publication_date` | `OB__.SIMAP.PUB.DATE` | DD.MM.YYYY → `date`. |
| `procedure_type` | `OB__.OB.PROC.VALUE` | Enum: `OPEN`/`RESTRICTED`/`OTHER` (+ Wahl/Wettbewerb variants seen). |
| `wto_covered` | `OB__.OB.WTO.VALUE` | Bool: `YES`/`NO`. |
| `procurement_office_code` | `OB__.OB.PROCUREMENT.VALUE` | Buyer office code (`BBL`, `ASTRA`, `OTHER`, …). |
| `authority_type` | `OB__.AUTHORITY.AUTH.TYPE.VALUE` | Enum: `FEDERATION`/`CANTON`/`MUNICIPALITY`/`UTILITY`/`OTHER`. |
| `authority_send_type` | `OB__.AUTHORITY.AUTH.SEND.TYPE` | Channel: `DOC`/`COPY`. |
| `authority.name` | `OB__.AUTHORITY.AUTH.CONTACT.AUTH.NAME` | |
| `authority.demand_party` | `OB__.AUTHORITY.AUTH.CONTACT.AUTH.DEMAND` | Internal "Beschaffungsstelle" — often same as `name`. Keep both for audit. |
| `authority.address.street` | `OB__.AUTHORITY.AUTH.CONTACT.ADDRESS.STREET` | |
| `authority.address.zipcode` | `OB__.AUTHORITY.AUTH.CONTACT.ADDRESS.ZIPCODE` | |
| `authority.address.city` | `OB__.AUTHORITY.AUTH.CONTACT.ADDRESS.CITY` | |
| `authority.address.country` | `OB__.AUTHORITY.AUTH.CONTACT.ADDRESS.COUNTRY` | ISO-3166-1 alpha-2; CH dominates but BF (Burkina Faso) appears in the sample for SDC tenders. |
| `submission_deadline.date` | `OB__.SPEC.OB__.CONDITIONS.OB__.COND.SEND.DEADLINE.OB__.COND.SEND.DEADLINE.DATE` | DD.MM.YYYY → `date`. |
| `documentation.cost_currency` | `OB__.SPEC.OB__.CONDITIONS.OB__.COND.DOC.OB__.COND.DOC.COST.CURRENCY` | `CHF`/`EUR`. |
| `conditions.technical.mode` | `OB__.SPEC.OB__.CONDITIONS.OB__.COND.TECHNICAL.VALUE` | Enum: `NOTICE` (inline) / `DOCUMENTS` (refer to dossier). Drives a workflow branch: when `DOCUMENTS`, Tier-B PDF extraction is mandatory; when `NOTICE`, the criteria are inline in the JSON. |
| `conditions.proof.mode` | `OB__.SPEC.OB__.CONDITIONS.OB__.COND.PROOF.VALUE` | Same enum, same branch logic for evidence requirements. |
| `contract.partial_offers` | `OB__.SPEC.OB__.CONTRACT.OB__.CONT.COND.CONT.PARTIALS.VALUE` | `YES`/`NO`/`NOT_SPECIFIED`. |
| `contract.variants_allowed` | `OB__.SPEC.OB__.CONTRACT.OB__.CONT.COND.CONT.VARIANTS.VALUE` | `YES`/`NO`/`NOT_SPECIFIED`. |
| `information.legal_basis` | `OB__.SPEC.OB__.INFORMATION.OB__.INFO.LEGAL` | Free-text legal-remedies paragraph. 99% populated. |

## Optional (50-95% across contract types)

| Schema field | Source path | Coverage note |
|---|---|---|
| `authority.address.email` | `…ADDRESS.EMAIL` | 97% overall; WORKS 100%. |
| `documentation.available.language` | `…COND.DOC.AVAILABLE.LANGUAGE.LANGUAGE.EC.VALUE` | 96% overall. Sometimes multi-valued (separate model for the LANGUAGE list). |
| `authority.canton_code` | `AUTH.CANTONCODE` | 94%. Missing for non-Swiss buyers (SDC offices abroad). |
| `offer.opening_date` | `…COND.OFFER.OPEN.…DATE` | 93% overall; drops to 80% for SUPPLIES. |
| `authority.type.activity` | `AUTH.TYPE.ACTIVITY` | 90% overall; 73% SUPPLIES. Sector code: `GENERAL_PUBLIC_SERVICES`, `RAILWAY_SERVICES`, etc. |
| `authority.type.sector` | `AUTH.TYPE.SECTOR` | 90% overall, same gap. |
| `contract.deadline_mode` | `CONT.COND.CONT.DEADLINE.VALUE` | 88% overall. `DATE`/`PERIOD`/etc. |
| `conditions.questions` | `COND.QUESTIONS` | 88%. Free-text or DD.MM.YYYY deadline for the Q&A round. Needs a parser that accepts either shape. |
| `conditions.offer_language` | `COND.LANGUAGE.LANGUAGE.EC.VALUE` | 83% overall; 67% SUPPLIES. |
| `authority.address.co` | `ADDRESS.CO` | 82%. "Care of" line. |

## Lists, lots, and code arrays

The flattening above collapses list indices to `[]`. The detail JSON commonly contains:

- `OB__.SPEC.OB__.CONTRACT.OB__.CONT.OBJ.CONT.CPV.LIST.CONT.CPV[].CODE` — array of CPV codes (mandatory primary, optional secondaries). Always 1-N.
- `OB__.SPEC.OB__.CONTRACT.OB__.CONT.OBJ.CONT.BKP.LIST.CONT.BKP[].CODE` — WORKS-specific, present when applicable.
- Lots: notices that publish multiple lots use a `OB__.LOTS.LOT[]` (or similar) subtree. Coverage on the WORKS sample suggests this is moderate; the schema must model `Lot { number, description, cpv_codes[], bkp_codes[], npk_codes[], quantity, estimated_value }`. Confirm exact shape on a multi-lot WORKS notice in the next session.

## Workflow branch flags derived from the schema

Two boolean derivations off the required fields drive the LangGraph workflow:

- `requires_tier_b_extraction = (conditions.technical.mode == 'DOCUMENTS') or (conditions.proof.mode == 'DOCUMENTS')` — when true, the workflow must parse the Ausschreibungsunterlagen PDF. When false, criteria are inline in the JSON and Tier B is optional.
- `requires_authorization_gate = (estimated_value > APPROVAL_THRESHOLD) or (procedure_type in {'OPEN', 'RESTRICTED'})` — drives the human-approval and tool-authorization checks before any mock-ERP write.

## What's deliberately not in this schema (yet)

- `line_items[]` — lives in the PDF dossier (Tier B). Pending Franck's sample PDFs.
- `estimated_value` and `currency` for the contract itself — surprisingly low coverage in the archive JSON for OB01 notices (values are often disclosed only at award stage `OB02`, or in the PDF). Will be added with a nullable type and a `disclosed_in` discriminator (`notice` | `award` | `dossier` | `not_disclosed`).
- `lots[].quantity` and `lots[].unit` — Tier B for the same reason.
- `award.contractor` / `award.value` — appears in OB02 (Zuschlag) notices, a separate publication type. Out of scope for the procurement-vertical MVP, which focuses on the bidding workflow.

## Next steps

1. Fetch one multi-lot WORKS notice and confirm the lot subtree shape.
2. Resolve the OB-section prefix repetition cleanly in the parser (define a `normalize_path()` helper next to the Pydantic models).
3. Once Franck delivers sample PDFs, draft Tier B (line items, quantities, units, evidence bboxes) from the dossier structure.
4. Implement the Pydantic v2 models in `backend/app/domains/procurement/schemas.py` during Phase 0.
