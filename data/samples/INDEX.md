# Sample Document Index

Two tiers per `docs/DATA_ACCESS.md`. Tier-A samples come from TED (public, redistributable but kept gitignored for repo hygiene). Tier-B samples come from SIMAP (gated, not redistributable; per-tender consent recorded in `log.md`).

Reviewers reproduce the Tier-A set with:

```bash
python scripts/fetch_ted_samples.py
```

The script reads the Tier-A table below and downloads `{lang}/notice/{pub}/pdf` plus `/en/notice/{pub}/xml` for each row into `data/samples/ted/` (gitignored).

## Tier A — TED Swiss notice PDFs

Selected 2026-05-16 from a stratified TED probe across `WORKS / SERVICES / SUPPLIES × DE / FR / IT`. Pool: 150 active Swiss-buyer notices published from 2026-03-01 onwards. Targeting parser bake-off diversity (3 Works / 1 Services / 1 Supplies × DE / FR / IT × federal / cantonal / municipal / utility).

| TED publication number | Lang | Nature | Procedure | Buyer | Buyer class | CPV (first) | Title (excerpt) | PDF URL | XML URL | Pub date | Size (PDF / XML) | Pages | Layout | Tables | Lots | Linked SIMAP notice ID |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 143577-2026 | DEU | Works | open | Gemeinde Kerns (AK Bautreuhand AG) | municipal | 45421146 (Einbau abgehängte Decken) | Sanierung Schulhaus Büchsmatt Kerns, **BKP 283.4 Deckenbekleidungen** | https://ted.europa.eu/de/notice/143577-2026/pdf | https://ted.europa.eu/en/notice/143577-2026/xml | 2026-03-02 | 132 KB / 20 KB | 4 | TBD | TBD | 1 | TBD |
| 143002-2026 | FRA | Works | open | Swissgrid AG — Engineering & Construction | utility | 45232210 (Bauarbeiten Freileitungen) | TR1570, 220kV Mühleberg–St-Triphon, Demontage- und Montagearbeiten | https://ted.europa.eu/fr/notice/143002-2026/pdf | https://ted.europa.eu/en/notice/143002-2026/xml | 2026-03-02 | 195 KB / 53 KB | 9 | TBD | TBD | TBD | TBD |
| 146139-2026 | ITA | Works | open | Ufficio federale delle strade USTRA, divisione infrastruttura stradale Est | federal | 45000000 + 45262310 (Bauarbeiten) | MP-110069 EP **Passo del San Gottardo (TI)**, Lotto 12B, opere da impresario costruttore | https://ted.europa.eu/it/notice/146139-2026/pdf | https://ted.europa.eu/en/notice/146139-2026/xml | 2026-03-03 | 142 KB / 33 KB | 6 | TBD | TBD | 1 (Lotto 12B) | TBD |
| 148983-2026 | FRA | Services | open | Transports publics de la région lausannoise SA | utility | 50220000 (Reparatur/Wartung Eisenbahnen) | Maintenance et services associés sur le matériel ferroviaire (TL) | https://ted.europa.eu/fr/notice/148983-2026/pdf | https://ted.europa.eu/en/notice/148983-2026/xml | 2026-03-04 | 129 KB / 21 KB | 5 | TBD | TBD | TBD | TBD |
| 142728-2026 | FRA | Supplies | open | Services industriels de Genève (SIG) — Direction Achats | utility | 31000000 (Elektrische Maschinen) | Poste HT/MT, fourniture d'équipements électriques | https://ted.europa.eu/fr/notice/142728-2026/pdf | https://ted.europa.eu/en/notice/142728-2026/xml | 2026-03-02 | 125 KB / 19 KB | 4 | TBD | TBD | TBD | TBD |

Diversity tally:
- **Nature**: 3 Works / 1 Services / 1 Supplies (sampling criteria).
- **Language**: 1 DEU / 3 FRA / 1 ITA — full Swiss trilingual coverage.
- **Buyer class**: 1 municipal / 1 federal / 3 utility (Swissgrid, TPL, SIG). Spans schools, power grid, federal highway, rail maintenance, and industrial supplies.
- **CPV span**: drop ceilings, overhead transmission lines, civil works, rail maintenance, electrical equipment.
- **BKP / lot signals in titles**: `BKP 283.4` (#143577), `Lotto 12B` (#146139).
- **Procedure**: all `open` (Offenes Verfahren) — consistent baseline for the parser bake-off.

Coverage gap acknowledged: no multi-lot notice with multiple `OB__.LOT[]` entries in this 5-pack. The San Gottardo notice (#146139) references a single lot (`Lotto 12B`). Multi-lot Tier-B testing remains a known limitation until a SIMAP dossier with full lot decomposition is sampled.

Linked SIMAP notice IDs (`meldungsnummer`) are TBD — TED publication numbers and SIMAP meldungsnummern do not map 1:1; cross-referencing via eForms XML or the archive API is a follow-up task.

## Tier B — SIMAP Ausschreibungsunterlagen (deferred)

| SIMAP project ID | SIMAP project URL | Interesse bekunden date | Files | Lang | Pages | Layout | Tables | Lots | Buyer | Contract type | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| _(none yet — Phase-1/2)_ | | | | | | | | | | | |

## Notes

- TED PDFs and XMLs are gitignored — see `.gitignore`. The downloader script populates `data/samples/ted/` locally on demand.
- SIMAP dossiers stay in `data/samples/simap/` (also gitignored). Each entry must reference an explicit per-tender consent timestamp from `log.md`.
- Do not commit binary PDFs / ZIPs / DOCX / XLSX to git, regardless of tier.
