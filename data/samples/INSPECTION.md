# Tier-A inspection notes

Manual inspection of the 5 TED Swiss notice PDFs catalogued in `INDEX.md`. Each PDF was opened and read end-to-end on 2026-05-16. Findings feed the parser bake-off (`docs/PARSER_BAKEOFF.md`) and inform the next revision of `docs/SCHEMA_DRAFT.md`.

## Summary

| # | Pub | Lang | Type | Pages | Layout | Tables | Lots | Notable |
|---|---|---|---|---|---|---|---|---|
| 1 | 143577-2026 | DEU | Call-for-tender (Wettbewerb, sub-type 16) | 4 | text-native, single column | 0 | 1 (LOT-0000) | Construction trade; deadline 30.03.2026; physical submission |
| 2 | 143002-2026 | FRA | Call-for-tender (Mise en concurrence, sub-type 17) | 9 | text-native, single column | 0 | **3 (LOT-0001, LOT-0002, LOT-0003)** | Utility (Swissgrid); SAP Ariba submission; multi-lot |
| 3 | 146139-2026 | ITA | Award (Risultati, sub-type 29) | 6 | text-native, single column | 0 typographic + **~15 inline quantity/unit pairs** | 1 (LOT-0000) | Federal USTRA; winner Ennio Ferrari SA; CHF 9.19 M; weighted criteria (CA1–CA5) |
| 4 | 148983-2026 | FRA | Award (Résultats, sub-type 30) | 5 | text-native, single column | 0 | 1 (LOT-0000) | Utility (TPL); winner Siemens Mobility AG; CHF 1.45 M |
| 5 | 142728-2026 | FRA | Award (Résultats, sub-type 29) | 4 | text-native, single column | 0 | 1 (LOT-0000) | Utility (SIG); winner Hitachi Energy AG; CHF 3.39 M |

All five are text-native PDFs (no scans, no images). No multi-column layouts. No ruled tables anywhere. Sections are numbered (1.x / 2.x / 5.x / 6.x / 8.x) and rendered as label:value pairs in indented prose blocks.

## Common fields (present in all 5)

Form metadata (always at top of page 1):
- Publication number (`pub` in INDEX), e.g. `143577-2026`.
- OJ S issue reference, e.g. `OJ S 42/2026 02/03/2026`.
- Form type (`Wettbewerb` / `Mise en concurrence` / `Risultati` / `Résultats`).
- Notice type (`Auftrags- oder Konzessionsbekanntmachung – Standardregelung` / `Avis d'attribution …`).
- Contract nature (`Bauleistungen` / `Travaux` / `Lavori` / `Services` / `Fournitures`).
- Multilingual title prefixed with country (`Schweiz – …` / `Suisse – …` / `Svizzera – …`).

Section 1 — Buyer:
- Official name.
- Email.
- Legal form of buyer.
- Activity of contracting authority.

Section 2 — Procedure:
- Title.
- Description (free text, often multi-sentence; truncated by TED with `<br>` markers in long lots).
- Procedure UUID.
- Procedure type (Offenes Verfahren / Aperta / Ouverte).
- 2.1.1 — Main nature of contract.
- 2.1.1 — CPV main classification (8-digit code + label).
- 2.1.4 — Legal basis (Directive 2014/24/EU or /25/EU).

Section 5 — Lot (one or more `5.1.` blocks):
- Lot ID (LOT-0000 for single-lot, LOT-0001..N for multi-lot).
- Lot title and description.
- 5.1.1 — Main + supplementary CPV codes.
- 5.1.2 — Place of execution (country always present; sometimes city/postal/NUTS).
- 5.1.3 — Estimated duration (start/end date).
- 5.1.6 — Whether the contract is covered by GPA / AMP.
- 5.1.10 — Award criteria (often a single "Critère: Qualité — see documents" stub; sometimes detailed weighted sub-criteria as in #146139).
- 5.1.15 — Framework agreement / dynamic procurement system (almost always "none").
- 5.1.16 — Review body (always Bundesverwaltungsgericht / Tribunal administratif fédéral / Tribunale amministrativo federale).

Section 8 — Organisations:
- ORG-0001 = the buyer (full postal address, NUTS region, phone, sometimes URL).
- ORG-0002 = Bundesverwaltungsgericht (BVGER) as review body. Always identical address (Postfach, 9023 St. Gallen).
- ORG-0003 = Simap.ch as TED eSender. Always identical address (Holzikofenweg 36, 3003 Bern). Useful as a parser anchor / sanity check.
- Award notices add ORG-0010 (the winner), with a language-prefixed name (`IT_Ennio Ferrari SA`, `FR_Siemens Mobility AG`, `FR_Hitachi Energy AG`).

Footer — Notice metadata:
- Identifier/version (UUID + `-01`).
- Form type (echoed).
- Notice subtype number (integer code).
- Date of dispatch.
- Official languages of the notice.
- Publication number (echoed).
- OJ S edition number and publication date.

## Fields present only in award notices (#146139, #148983, #142728)

Section 6 — Results:
- Total contract value (currency + amount, e.g. `9 186 437,85 CHF`).
- 6.1 — Result per lot, with selection status.
- 6.1.2 — Winner (org reference, offer ID, offer value, ranking, variant flag, subcontracting flag, contract conclusion date).
- 6.1.4 — Statistical info: bid count, lowest/highest admissible bid value.

Plus the winner's organisation entry in section 8.

## Fields present only in call-for-tender notices (#143577, #143002)

- 5.1.11 — Document access (always "L'accès à certains documents de marché est restreint" + a SIMAP redirect URL with a long Base64-encoded context blob, often wrapping across lines).
- 5.1.12 — Submission conditions: electronic submission allowed?, reason if not, languages accepted for bids, e-catalog allowed?, variants allowed?, multiple bids allowed?, deadline + validity period, public bid opening info.
- Communication channel (always "Simap.ch").

## Inconsistently formatted fields (reviewer-risk)

- **Submission deadline** (#143577): `30/03/2026 16:00:00 (UTC+02:00) Osteuropäische Zeit, Mitteleuropäische Sommerzeit`. The verbal timezone name is contradictory ("Eastern European Time" alongside "Central European Summer Time"); the trustworthy datum is the `(UTC+02:00)` offset.
- **Currency / number format**: CHF amounts use non-breaking space as thousands separator and comma as decimal (`9 186 437,85 CHF`). Will trip naive `int()` parsers.
- **Winner name prefix**: `IT_Ennio Ferrari SA`, `FR_Siemens Mobility AG`, `FR_Hitachi Energy AG`. The `IT_` / `FR_` prefix is the **notice language**, not the company's country. Easy to mis-extract as country.
- **Lot numbering convention**: most notices use `LOT-0000` for the only lot, but #143002 starts numbering at `LOT-0001`. Don't assume `LOT-0000` is always present.
- **CPV duplication**: #143002 shows `cpv=['45232210', '45232210', '45232210', '45232210', '45232210']` — the same code repeated 5× per lot (likely once per supplementary classification). Deduplicate before counting.
- **Quantity prose vs structured data**: #146139's lot description embeds ~15 quantity/unit pairs in a single Italian paragraph using ` - ` and ` -- ` as list separators. Extracting these as structured line items is a Tier-A stretch goal; doing it reliably is more of a Tier-B problem.
- **Description truncation**: TED renders long lot descriptions with mid-sentence cutoffs and `<br>` tags. #143577 ends a sentence with `Sanierung +` on page 2 and continues with `Erweiterung Schulhaus …` on page 3. The XML carries the full description; the PDF does not.
- **HTML residue in field values**: `<strong>`, `<br>` tags appear as literal text inside extracted values (#143577). Strip in post-processing.

## Worst layout failure modes

1. **Page-break truncation of prose blocks** (all 5 PDFs). Footer "143577-2026 … Page X/Y" interrupts paragraphs; parsers must rejoin across pages.
2. **Multi-line URLs without continuation markers**. SIMAP redirect URLs (`context=eyJwYWdlIjoicHJvamVjdCIs…`) wrap across 2–3 PDF lines. A reliable extractor must detect and rejoin Base64-looking blobs.
3. **Duplicated section IDs per lot** (#143002). Each lot block contains its own 5.1.1 / 5.1.2 / 5.1.6 / 5.1.9 / 5.1.10 / 5.1.12 / 5.1.16 — identical headings, different values. A parser keyed only on heading text will collapse them; must scope by enclosing `5.1. Lot: LOT-XXXX` block.
4. **Multilingual label set**. Every field label appears in 3 languages across the 5 samples: "Beschaffer" / "Acheteur" / "Committente"; "Nomenclature principale (cpv)" / "Haupteinstufung (cpv)" / "Classificazione principale (cpv)". The XML uses a single canonical eForms field name (`BT-262`, etc.); the PDF doesn't. Three strategies: (a) language-aware label map, (b) structural scrape using indentation + numbering, or (c) parse only the XML and use the PDF for visual cross-check.
5. **Award-criteria nesting**. #146139 has 5 weighted criteria (CA1 prezzo + CA2–CA5 quality), with each quality criterion further split into weighted sub-criteria ("2.1 attività 2026 3% 2.2 attività 2027 3% …"). A reasonable schema must model criterion → sub-criterion → weight, not flatten.
6. **Empty / placeholder values**. Many fields contain "Noch nicht bekannt" / "Pas encore connues" / "Non ancora noto". A parser must distinguish "field present but unknown" from "field absent"; both look like missing values otherwise.

## Per-notice notes

### 143577-2026 — Gemeinde Kerns, BKP 283.4 Deckenbekleidungen (DEU, call)
- 4 pages. Single lot. Construction trade (suspended ceilings, wood-based panels) inside a school renovation project.
- Submission deadline 30.03.2026 16:00 CEST, physical envelope with prescribed cover label (the cover-label string contains `<strong>` HTML residue).
- Reviewer-risk: TED footer truncation of the submission-address paragraph between pages 2–3.
- Good first parser test: clean, short, single-lot, one CPV.

### 143002-2026 — Swissgrid TR1570 220 kV Mühleberg–St-Triphon (FRA, call)
- 9 pages. **3 lots** (LOT-0001/02/03), each repeating the full 5.1.x subsection block.
- Submission via SAP Ariba (off-platform — relevant for the Tier-B story; SIMAP only hosts the notice).
- Lots accept bidders for up to 3 lots and can be awarded all 3 to one bidder.
- Reviewer-risk: lots are described in nearly identical prose; a per-lot schema must keep them distinct rather than dedup.
- Stress test for the parser: multi-lot, multilingual label echo, repeated section IDs.

### 146139-2026 — USTRA San Gottardo Lotto 12B (ITA, award)
- 6 pages. Single lot. Federal road agency. Massive description: 12+ classes of intervention (bridge resurfacing, retaining walls, rockfall protection, anchor installation) with ~15 quantity/unit pairs inline.
- Winner: `IT_Ennio Ferrari SA`, large enterprise, Ticino-based. Bid value CHF 9 186 437,85 (single bid in admissible range — 3 bids received, all at the same value, suggesting a typo or single-value lot).
- Award criteria CA1 (price, 40%), CA2 duration (15%, with year-by-year sub-criteria), CA3 plan quality (15%), CA4 offer quality (15%), CA5 key-person experience (15%).
- Reviewer-risk: highest extraction value here; rich award-criteria structure and embedded quantity prose.

### 148983-2026 — TPL bogies métro m1 (FRA, award)
- 5 pages. Single lot. Public-transport utility (Lausanne). Service notice for inspection and refurbishment of up to 70 bogie frames.
- Winner: `FR_Siemens Mobility AG` (Wallisellen / ZH). Bid value CHF 1 446 167,21. 2 bids received, both at the same value (again suspicious of the data quality on the "range" field).
- No detailed award-criteria weights; standard "in documents" boilerplate.
- Note: `Voies de droit … Le présent avis n'est, par conséquent, pas sujet à recours.` — recovery rights already disclosed individually. Different boilerplate from the other awards.

### 142728-2026 — SIG GIS 130 kV STEP d'Aïre (FRA, award)
- 4 pages. Single lot. Cantonal utility (Genève). Supplies notice for SF6-free 130 kV gas-insulated switchgear with control + protection.
- Winner: `FR_Hitachi Energy AG` (Zürich). Bid value CHF 3 388 935,00. 3 bids, all at same value (same statistical artifact).
- Shortest of the five; least field coverage; useful as a "minimum viable record" baseline.

## Take-aways for next steps

1. **Schema needs a `notice_type` discriminator** (call-for-tender vs award) controlling whether Section 6 (Results) is required. Sub-type integer codes (16/17 = standard call; 29/30 = standard award) are a clean enum.
2. **Schema must model lots as a list with their own sub-section blocks**, not a single lot record. Confirmed by #143002.
3. **Tier-A vs Tier-B boundary is sharper than expected**: TED PDFs give us clean notice-level fields but the dossier-level "BoM with quantities and unit prices" lives behind SIMAP login. #146139's inline quantity prose is a partial Tier-B substitute — useful for a stretch demo but not a substitute for the real BoM.
4. **The XML is preferable for ground-truth comparisons**: PDF rendering truncates long descriptions and inserts HTML residue. Parser bake-off should evaluate extraction quality against the XML field values for the same notice, not against hand-keyed labels.
5. **Standard parser anchors**: every notice has a fixed ORG-0002 (BVGER) and ORG-0003 (Simap.ch). These can serve as sentinel records during extraction validation — if either is missing or malformed, the parse is suspect.
6. **No multi-column or scanned PDFs in this sample**. The harder layout cases (multi-column, embedded images, scan-only) are not represented. If we want a stress test for the parser, we'll need either older OJ-S PDFs or a Tier-B SIMAP dossier (likely scanned construction drawings).
