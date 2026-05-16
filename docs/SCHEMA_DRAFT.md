# Procurement schema draft

Status: **second draft** — refreshed against the 5 TED Tier-A samples and their eForms XML on 2026-05-16 (session 8). Not yet implemented as Pydantic. Supersedes the first draft, which was grounded only in `archiv.simap.ch` JSON.

The schema now spans two notice types and two ground-truth sources, with a clean discriminator and a multi-lot model verified against #143002.

## Tier split (unchanged)

- **Tier A** (this document): notice-level fields. Inputs = TED notice PDFs; ground truth = TED eForms XML and/or `archiv.simap.ch` JSON for the same project.
- **Tier B** (deferred): line-item / BoM fields extracted from full Ausschreibungsunterlagen dossiers. Drafted once SIMAP samples are available.

## How this draft was produced

- 5 TED Swiss notice PDFs read end-to-end (manual inspection notes in [`data/samples/INSPECTION.md`](../data/samples/INSPECTION.md)).
- Two notice subtypes observed: **call-for-tender** (`ContractNotice`, subtype 16/17) and **award** (`ContractAwardNotice`, subtype 29/30). Three of the five are awards.
- One genuinely multi-lot notice (#143002 Swissgrid, 3 lots) confirms the list-of-lots shape.
- One inline-quantity-prose notice (#146139 San Gottardo, ~15 quantity-unit pairs packed into Italian description prose) defines the Tier-A stretch field.
- eForms XML paths extracted by parsing the corresponding `.xml` files; archive-API paths carried forward from the first draft (see [`data/analysis/notice_field_coverage.md`](../data/analysis/notice_field_coverage.md)).

## Sources and PDF-vs-XML asymmetry

For every TED-published Swiss notice, three artefacts represent the same record at different fidelities:

| Surface | Fidelity | Notes |
|---|---|---|
| **TED eForms XML** | Canonical | Multilingual; clean values; no truncation. Use as ground truth. URL: `/en/notice/{n}/xml` |
| **TED notice PDF** | Rendered | Single language; truncates long descriptions with `<br>` markers; leaks `<strong>` / `<br>` HTML tags into field values; breaks long URLs across lines; footer page-breaks interrupt prose. URL: `/{lang}/notice/{n}/pdf` |
| **archiv.simap.ch `/detail` JSON** | Mirror | Available for pre-July-2024 notices only; field tree uses SIMAP's `OB__.SPEC.OB__.COND.*` nesting (different paths but largely overlapping content) |

Operational rule for the workflow: **extract from PDF, validate against XML**. PDF is the realistic input a portfolio reviewer will recognise; XML is the comparison oracle. The eForms XML uses canonical eForms BT-codes and a single label vocabulary; the PDF uses three sets of localised labels ("Beschaffer" / "Acheteur" / "Committente") and inserts visual noise.

## Modelling principles

1. **Discriminator-first**: every notice is either a `CallForTenderNotice` or an `AwardNotice`. Same base, different required sections. Discriminator field = `notice_type: Literal['call', 'award']`, derived from the XML root element (`ContractNotice` vs `ContractAwardNotice`) and cross-checked against `NoticeSubType/SubTypeCode` (16/17 = call; 29/30 = award).
2. **Lots are a list, not a dict**: each lot is a self-contained sub-model with its own ID (`LOT-0000` for single-lot notices; `LOT-0001`, `LOT-0002`, … when the notice has true multi-lot structure — confirmed in #143002).
3. **Multilingual strings preserved as `dict[ISO-639-3, str]`** for fields the eForms XML stores multilingually (`Name`, `Description`, `Note`). PDF extraction populates only one entry; XML cross-check can fill others.
4. **Coded enums everywhere coded values exist**: `procedure_type`, `procurement_type`, `notice_subtype`, `award_criterion_type`, `winner_selection_status`, etc. — all map to `Literal[...]` or `StrEnum` against the eForms code list named in the XML attribute (`listName=...`).
5. **Evidence references per extracted field**: each field carries `evidence_ref: SourcePath` pointing to PDF page+bbox at extraction time; the XML cross-check carries a `xml_path` for the canonical comparison.
6. **Free-text legal / condition paragraphs are preserved verbatim** (`AppealTerms/PresentationPeriod/Description`, `Note`, `Description`). Don't summarise at parse time — a human reviewer scans them as-is.

## Top-level shape

```text
Notice (discriminated union by notice_type)
├── NoticeHeader          (always)
├── ContractingParty      (always)
├── ProcurementProject    (always — notice-level)
├── Lots[]                (always — at least 1; see Lot model below)
├── Organizations[]       (always — buyer + BVGER + Simap-as-eSender + optional winners)
├── Publication           (always — OJ-S metadata)
└── NoticeResult          (award only — see AwardNotice extension below)
```

## Common Pydantic models (sketch)

### `NoticeHeader`

| Field | Type | XML path (eForms) | Archive-API path | Source coverage |
|---|---|---|---|---|
| `publication_number` | `str` (`{n}-{YYYY}`) | `efext:Publication/NoticePublicationID` (zero-padded) | — | TED only |
| `notice_uuid` | `UUID` | `cbc:ID [schemeName=notice-id]` | — | TED only |
| `project_uuid` | `UUID` | `cbc:ContractFolderID` | `OB__.OB.IDENT` | both |
| `notice_type` | `Literal['call','award']` | root element name | — | TED |
| `notice_subtype` | `int` (16/17/29/30) | `efext:NoticeSubType/SubTypeCode` | — | TED |
| `version_id` | `str` | `cbc:VersionID` | — | TED |
| `dispatch_datetime` | `datetime` (TZ-aware) | `cbc:IssueDate` + `cbc:IssueTime` | — | TED |
| `notice_language` | `ISO-639-3` | `cbc:NoticeLanguageCode` | — | TED |
| `additional_languages` | `list[ISO-639-3]` | `cbc:AdditionalNoticeLanguage/cbc:ID` (repeatable) | — | TED |
| `regulatory_basis` | `str` (e.g. `32014L0024`) | `cbc:RegulatoryDomain` | — | TED |
| `eforms_sdk_version` | `str` | `cbc:CustomizationID` | — | TED |

### `Publication`

| Field | Type | XML path | Notes |
|---|---|---|---|
| `ojs_publication_id` | `str` (zero-padded `00146139-2026`) | `efext:Publication/NoticePublicationID` | OJ-S notice ID; matches `publication_number` once leading zeros stripped |
| `ojs_gazette_id` | `str` (`43/2026`) | `efext:Publication/GazetteID` | OJ-S issue |
| `publication_date` | `date` | `efext:Publication/PublicationDate` | OJ-S publication date |

### `ContractingParty` (the buyer)

| Field | Type | XML path | Archive-API path | Notes |
|---|---|---|---|---|
| `organization_ref` | `str` (`ORG-0001`) | `cac:ContractingParty/cac:Party/cac:PartyIdentification/cbc:ID` | — | Reference into `Organizations[]` |
| `legal_form_code` | `str` | `cac:ContractingParty/cac:ContractingPartyType/cbc:PartyTypeCode [listName=buyer-legal-type]` | `OB__.OB.PROCUREMENT.VALUE` | E.g. `body-pl-cga` (body of public law, controlled by central gov authority) |
| `activity_type_code` | `str` | `cac:ContractingParty/cac:ContractingActivity/cbc:ActivityTypeCode` | `OB__.AUTHORITY.AUTH.TYPE.ACTIVITY` | listName is **`authority-activity`** (classical buyer) or **`entity-activity`** (utility) — a meaningful structural signal |
| `is_utility` | `bool` (derived) | from `listName` attribute above | — | True when activity is `entity-activity` (utilities directive applies; affects regulatory_basis) |

### `Address` (reused)

| Field | Type | XML path |
|---|---|---|
| `street` | `str` | `cac:PostalAddress/cbc:StreetName` |
| `city` | `str` | `cac:PostalAddress/cbc:CityName` |
| `postal_code` | `str` | `cac:PostalAddress/cbc:PostalZone` |
| `nuts_region` | `str` | `cac:PostalAddress/cbc:CountrySubentityCode [listName=nuts]` |
| `country` | `ISO-3166-1 alpha-3` | `cac:PostalAddress/cac:Country/cbc:IdentificationCode [listName=country]` |

### `Organization` (each entry of `Organizations[]`)

| Field | Type | XML path |
|---|---|---|
| `id` | `str` (`ORG-NNNN`) | `efext:Organizations/efac:Organization/efac:Company/cac:PartyIdentification/cbc:ID` |
| `name` | `dict[lang, str]` | `efac:Company/cac:PartyName/cbc:Name [languageID=*]` |
| `address` | `Address` | `efac:Company/cac:PostalAddress` |
| `phone` | `str?` | `efac:Company/cac:Contact/cbc:Telephone` |
| `email` | `EmailStr?` | `efac:Company/cac:Contact/cbc:ElectronicMail` |
| `website` | `HttpUrl?` | `efac:Company/cbc:WebsiteURI` |
| `registration_id` | `str?` | `efac:Company/cac:PartyLegalEntity/cbc:CompanyID` |
| `company_size` | `Literal['micro','small','medium','large']?` | `efac:Company/cbc:CompanySizeCode [listName=economic-operator-size]` (typically populated for winners only) |
| `is_natural_person` | `bool` | `efac:Organization/efbc:NaturalPersonIndicator` |
| `is_listed_on_regulated_market` | `bool` | `efac:Organization/efbc:ListedOnRegulatedMarketIndicator` |
| `roles` | `list[str]` (derived) | by cross-referencing how this `ORG-NNNN` is referred to elsewhere in the document |

Sentinel entries (always present, useful as parser anchors):
- ORG-0002 = Bundesverwaltungsgericht (review body). Always `Postfach, 9023 St. Gallen, CH`.
- ORG-0003 = Simap.ch (TED eSender). Always `Holzikofenweg 36, 3003 Bern, CH`.

### `ProcurementProject` (notice-level)

| Field | Type | XML path | Archive-API path |
|---|---|---|---|
| `title` | `dict[lang, str]` | `cac:ProcurementProject/cbc:Name [languageID=*]` | `OB__.SPEC.OB__.CONTRACT.OB__.CONT.OBJ.CONT.NAME` |
| `description` | `dict[lang, str]` | `cac:ProcurementProject/cbc:Description [languageID=*]` | `OB__.SPEC.OB__.CONTRACT.OB__.CONT.OBJ.CONT.DESCR` |
| `contract_nature` | `Literal['works','services','supplies']` | `cac:ProcurementProject/cbc:ProcurementTypeCode [listName=contract-nature]` | derived from `OB__` section type |
| `main_cpv` | `CPVCode` | `cac:ProcurementProject/cac:MainCommodityClassification/cbc:ItemClassificationCode [listName=cpv]` | `OB__.SPEC.…CONT.CPV.LIST.CONT.CPV[0].CODE` |
| `awarding_rationale_note` | `dict[lang, str]?` | `cac:ProcurementProject/cbc:Note [languageID=*]` | — | Award only ("Motivo della decisione di aggiudicazione") |

### `Lot` (one entry per `cac:ProcurementProjectLot`, list — minimum 1)

The Lot model is shared by call and award notices. Award-specific fields are nullable on call notices.

| Field | Type | XML path (within `cac:ProcurementProjectLot`) |
|---|---|---|
| `id` | `str` (`LOT-0000` / `LOT-0001` / …) | `cbc:ID [schemeName=Lot]` |
| `title` | `dict[lang, str]` | `cac:ProcurementProject/cbc:Name` |
| `description` | `dict[lang, str]` | `cac:ProcurementProject/cbc:Description` |
| `main_cpv` | `CPVCode` | `cac:ProcurementProject/cac:MainCommodityClassification/cbc:ItemClassificationCode` |
| `additional_cpvs` | `list[CPVCode]` | `cac:ProcurementProject/cac:AdditionalCommodityClassification/cbc:ItemClassificationCode` (repeatable; deduplicate) |
| `location_country` | `ISO-3166-1` | `…RealizedLocation/cac:Address/cac:Country/cbc:IdentificationCode` |
| `location_region` | `str?` | `…RealizedLocation/cac:Address/cbc:Region` (e.g. `anyw-cou` = anywhere-in-country, NUTS-code, …) |
| `location_description` | `dict[lang, str]?` | `…RealizedLocation/cbc:Description` |
| `planned_start` | `date?` | `cac:ProcurementProject/cac:PlannedPeriod/cbc:StartDate` |
| `planned_end` | `date?` | `cac:ProcurementProject/cac:PlannedPeriod/cbc:EndDate` |
| `max_renewals` | `int?` | `cac:ProcurementProject/cac:ContractExtension/cbc:MaximumNumberNumeric` |
| `renewal_note` | `dict[lang, str]?` | `cac:ProcurementProject/cac:ContractExtension/cac:Renewal/cac:Period/cbc:Description` |
| `eu_funded` | `bool` (derived) | `cac:TenderingTerms/cbc:FundingProgramCode [listName=eu-funded]` (`no-eu-funds` vs `eu-funds`) |
| `gpa_covered` | `bool` | `cac:TenderingProcess/cbc:GovernmentAgreementConstraintIndicator` |
| `awarding_criteria` | `list[AwardingCriterion]` | `cac:TenderingTerms/cac:AwardingTerms/cac:AwardingCriterion/cac:SubordinateAwardingCriterion` (list) — see model below |
| `awarding_criteria_fallback_note` | `dict[lang, str]?` | `cac:TenderingTerms/cac:AwardingTerms/cac:AwardingCriterion/cbc:CalculationExpression` (used when weights live in dossier instead of inline) |
| `appeal_period_note` | `dict[lang, str]` | `cac:TenderingTerms/cac:AppealTerms/cac:PresentationPeriod/cbc:Description` |
| `appeal_receiver_org_ref` | `str` (`ORG-0002`) | `cac:TenderingTerms/cac:AppealTerms/cac:AppealReceiverParty/cac:PartyIdentification/cbc:ID` |
| `additional_information_org_ref` | `str` (`ORG-0001`) | `cac:TenderingTerms/cac:AdditionalInformationParty/cac:PartyIdentification/cbc:ID` |
| `tender_validity_days` | `int?` | `cac:TenderingTerms/cac:TenderValidityPeriod/cbc:DurationMeasure [unitCode=DAY]` |
| `tender_languages` | `list[ISO-639-3]` | `cac:TenderingTerms/cac:Language/cbc:ID` |
| `payment_terms_note` | `dict[lang, str]?` | `cac:TenderingTerms/cac:PaymentTerms/cbc:Note` |
| `electronic_invoice_required` | `bool?` | derived from `cac:TenderingTerms/cac:PostAwardProcess` flags |
| `electronic_order_used` | `bool?` | `cac:TenderingTerms/cac:PostAwardProcess/cbc:ElectronicOrderUsageIndicator` |
| `electronic_payment_used` | `bool?` | `cac:TenderingTerms/cac:PostAwardProcess/cbc:ElectronicPaymentUsageIndicator` |
| `submission_method_code` | `str?` | `cac:TenderingProcess/cbc:SubmissionMethodCode [listName=esubmission]` (e.g. `not-allowed`) |
| `submission_method_reason` | `str?` | `cac:TenderingProcess/cac:ProcessJustification/cbc:ProcessReasonCode [listName=no-esubmission-justification]` |
| `submission_method_description` | `dict[lang, str]?` | `cac:TenderingProcess/cac:ProcessJustification/cbc:Description` |
| `submission_deadline_date` | `date?` | `cac:TenderingProcess/cac:TenderSubmissionDeadlinePeriod/cbc:EndDate` |
| `submission_deadline_time` | `time?` (TZ-aware) | `cac:TenderingProcess/cac:TenderSubmissionDeadlinePeriod/cbc:EndTime` |
| `framework_agreement_code` | `str?` | `cac:TenderingProcess/cac:ContractingSystem/cbc:ContractingSystemTypeCode [listName=framework-agreement]` (usually `none`) |
| `document_access_restricted` | `bool?` | derived from `cac:TenderingTerms/cac:CallForTendersDocumentReference/cbc:DocumentType` (`restricted-document`) |
| `document_access_url` | `HttpUrl?` | `cac:TenderingTerms/cac:CallForTendersDocumentReference/cac:Attachment/cac:ExternalReference/cbc:URI` (always a SIMAP redirect for Swiss notices) |
| `award_result` | `LotAwardResult?` | award-only — see model below |
| `line_item_prose` | `list[InlineLineItem]?` | **Tier-A stretch field** — see model below |

### `AwardingCriterion`

| Field | Type | XML path |
|---|---|---|
| `criterion_type` | `Literal['price','quality','cost']` | `cbc:AwardingCriterionTypeCode [listName=award-criterion-type]` |
| `name` | `dict[lang, str]?` | `cbc:Name` |
| `description` | `dict[lang, str]?` | `cbc:Description` |
| `weight_kind` | `Literal['per-exa','per-mid','per-min','per-max',…]?` | `cac:AwardCriterionParameter/cbc:ParameterCode [listName=number-weight]` |
| `weight_value` | `Decimal?` | `cac:AwardCriterionParameter/cbc:ParameterNumeric` |
| `subordinate` | `list[AwardingCriterion]?` | criteria can nest (e.g. #146139 CA2.1 … CA2.5 sub-weights) |

When inline weights aren't present, the parent `awarding_criteria` is empty and `awarding_criteria_fallback_note` carries the prose ("Les critères d'adjudication sont définis dans les documents").

### `LotAwardResult` (award notice only)

Nullable per lot — only populated when the discriminator is `award` and a winner has been selected. Sourced from `efext:NoticeResult` cross-referenced by `efext:NoticeResult/LotResult/TenderLot/cbc:ID` matching the lot's `id`.

| Field | Type | XML path (within `efext:NoticeResult`) |
|---|---|---|
| `result_id` | `str` (`RES-NNNN`) | `efac:LotResult/cbc:ID [schemeName=result]` |
| `lot_ref` | `str` (`LOT-NNNN`) | `efac:LotResult/efac:TenderLot/cbc:ID [schemeName=Lot]` |
| `selection_status` | `Literal['selec-w','no-w','clos-aw',…]` | `efac:LotResult/cbc:TenderResultCode [listName=winner-selection-status]` |
| `winning_tender_ref` | `str` (`TEN-NNNN`) | `efac:LotResult/efac:LotTender/cbc:ID [schemeName=tender]` |
| `winning_tender_amount` | `Money` (`Decimal` + ISO-4217) | `efac:LotTender/cac:LegalMonetaryTotal/cbc:PayableAmount [currencyID=*]` (after joining via `TEN-NNNN`) |
| `winning_tender_uuid` | `UUID` | `efac:LotTender/cac:TenderReference/cbc:ID` |
| `lowest_tender_amount` | `Money?` | `efac:LotResult/cbc:LowerTenderAmount [currencyID=*]` |
| `highest_tender_amount` | `Money?` | `efac:LotResult/cbc:HigherTenderAmount [currencyID=*]` |
| `tender_count` | `int` | `efac:LotResult/efac:ReceivedSubmissionsStatistics/cbc:StatisticsNumeric` (with `StatisticsCode = tenders`) |
| `contract_id` | `str` (`CON-NNNN`) | `efac:LotResult/efac:SettledContract/cbc:ID` |
| `contract_signed_date` | `date?` | `efac:SettledContract/cbc:IssueDate` (after joining via `CON-NNNN`) |
| `contract_reference_id` | `str?` (e.g. `N/A`) | `efac:SettledContract/cac:ContractReference/cbc:ID` |
| `winner_org_ref` | `str` (`ORG-NNNN`) | `efac:TenderingParty/efac:Tenderer/cbc:ID` (after joining via `TPA-NNNN`) |
| `subcontracting` | `Literal['yes','no','not-applicable']?` | `efac:LotTender/efac:SubcontractingTerm/cbc:TermCode [listName=applicability]` |
| `ranked` | `bool` | `efac:LotTender/cbc:TenderRankedIndicator` |
| `is_variant` | `bool` | `efac:LotTender/cbc:TenderVariantIndicator` |

### `NoticeResult` (award-notice top-level)

| Field | Type | XML path |
|---|---|---|
| `total_amount_awarded` | `Money?` | `efext:NoticeResult/cbc:TotalAmount` |
| `lot_results` | `list[LotAwardResult]` | derived as above; one per `efac:LotResult` |

### `InlineLineItem` — Tier-A stretch field

Defined to capture the case observed in #146139 (San Gottardo), where ~15 quantity-unit pairs are packed into a free-text description rather than a structured BoM. Extraction is opportunistic (regex over the lot description, validated against eForms XML's `cbc:Description` content); fields are best-effort.

| Field | Type | Source |
|---|---|---|
| `description` | `str` | lhs of `:` separator |
| `quantity` | `Decimal?` | `circa <num>` pattern |
| `unit` | `str?` (`t`, `m`, `m2`, `m3`, `kg`, …) | rhs token |
| `evidence_span` | `tuple[int, int]` | char offsets within `lot.description` (verbatim source) |

Marked `Optional[list[InlineLineItem]]` on `Lot`. Empty list for notices without inline quantity prose (4 of 5 samples). Real BoMs with quantity + unit + estimated price live in Tier B (SIMAP dossier).

## Call-for-tender specifics

A `CallForTenderNotice` is a `Notice` where `notice_type == 'call'` (subtype 16/17). Required fields beyond the common shape:

- `LotDistribution` (notice-level, present when the notice has true multi-lot structure):
  - `max_lots_submitted_per_bidder`: `int?` (`cac:TenderingTerms/cac:LotDistribution/cbc:MaximumLotsSubmittedNumeric`)
  - `max_lots_awarded_per_bidder`: `int?` (`cac:TenderingTerms/cac:LotDistribution/cbc:MaximumLotsAwardedNumeric`)
- `procedure_type` (notice-level): `Literal['open','restricted','negotiated-with-call','negotiated-without-call','competitive-dialogue','innovation-partnership','design-contest','other']` from `cac:TenderingProcess/cbc:ProcedureCode [listName=procurement-procedure-type]`
- `accelerated_procedure` (notice-level): `bool` from `cac:TenderingProcess/cac:ProcessJustification/cbc:ProcessReasonCode [listName=accelerated-procedure]`
- Lot-level `submission_deadline_*`, `submission_method_*`, `document_access_*` (all listed in `Lot` model) are **required** on a `CallForTenderNotice`. On an `AwardNotice` they're typically absent.

## Award notice specifics

An `AwardNotice` is a `Notice` where `notice_type == 'award'` (subtype 29/30). Required fields beyond the common shape:

- `notice_result: NoticeResult` (see model above) — required, non-empty `lot_results`.
- `lots[].award_result: LotAwardResult` — required for every lot that has a `selection_status` of `selec-w` (winner selected). Lots with `no-w` (no winner) carry a `LotAwardResult` with the `selection_status` set and other fields null.
- `awarding_rationale_note` on `ProcurementProject` — usually populated with the buyer's free-text rationale.

Lot-level submission fields (`submission_deadline_*`, `submission_method_*`, `document_access_*`) are absent on award notices.

## Workflow branch flags (derived)

These flags drive the LangGraph workflow's branching. They are computed from extracted fields, not stored separately.

- `requires_tier_b_extraction = (any lot has line_item_prose) or (notice has document_access_restricted with a SIMAP URL)` — when true, the workflow surfaces a "fetch dossier from SIMAP" task with per-tender consent.
- `requires_authorization_gate = (notice_type == 'call' and procedure_type in {'open','restricted'}) or (any lot has award_result.winning_tender_amount > APPROVAL_THRESHOLD)` — gates the mock-ERP write.
- `is_multilot = len(lots) > 1` — UI hint; also drives per-lot human-review surfacing.
- `is_award_with_unanimous_bids = (lowest_tender_amount == highest_tender_amount) and tender_count > 1` — flagged as a data-quality anomaly. Observed in 3 of 3 award samples; almost certainly a TED publishing convention rather than reality.

## Coverage / known gaps

- **No scanned PDFs** in the Tier-A sample set — all 5 are text-native single-column. Scanned-dossier handling is Tier-B.
- **No prior-information notices** (PIN), **no design contests** (`CONTEST`). Schema can extend cleanly later.
- **Currency assumed CHF/EUR** based on observed samples; the schema permits any ISO-4217.
- **Sub-criterion nesting depth = 2** in the sample (CA2 → CA2.1 …). The model allows arbitrary depth via the recursive `subordinate` field on `AwardingCriterion`.
- **Linked SIMAP `meldungsnummer`** is still TBD per notice — the eForms XML does not appear to carry the SIMAP internal ID directly; mapping must go through `ContractFolderID` (procedure UUID, present in both TED and SIMAP) which is a follow-up matching task.

## Open questions

- Do PIN (prior-information) notices appear in the active Swiss feed? Worth a separate small probe before locking the discriminator to just `call | award`.
- Should `Lot.line_item_prose` be Tier A or Tier B? Current call: Tier A as a stretch field — easy to extract, cheap to evaluate, narrow in scope. Real BoMs stay Tier B.
- Should we model `efext:Organizations` membership of `ORG-0003 = Simap.ch` and use it as a hard validation anchor? Leaning yes.

## Next

- Implement these models in `backend/app/domains/procurement/schemas.py` during Phase 0 (Pydantic v2, `model_config = ConfigDict(extra='forbid')`, discriminator union).
- Probe at least one prior-information notice to confirm the discriminator only needs `call | award`.
- Build a small `tools/match_ted_simap.py` that takes a TED `ContractFolderID` and queries the archive API for a matching SIMAP `meldungsnummer`, so Tier-A samples can populate the `Linked SIMAP notice ID` column in `INDEX.md`.
- Start the parser bake-off (pdfplumber / PyMuPDF / Docling) using the Tier-A PDFs as input and the eForms XML as the comparison oracle, per the PDF-vs-XML asymmetry rule above.
