# Sample Document Index

Two tiers per `docs/DATA_ACCESS.md`. Tier-A samples come from TED (public, redistributable but kept gitignored for repo hygiene). Tier-B samples come from SIMAP (gated, not redistributable; per-tender consent recorded in `log.md`).

Reviewers can reproduce the Tier-A set by running `scripts/fetch_ted_samples.py` (not yet written) against the publication numbers listed below.

## Tier A — TED Swiss notice PDFs

| TED publication number | PDF URL | XML URL | Retrieved | Lang | Pages | Size | Layout | Tables | Lots | Buyer | Contract type | Linked SIMAP notice ID |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| _(none yet — pending stratified probe)_ | | | | | | | | | | | | |

## Tier B — SIMAP Ausschreibungsunterlagen (deferred)

| SIMAP project ID | SIMAP project URL | Interesse bekunden date | Files | Lang | Pages | Layout | Tables | Lots | Buyer | Contract type | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| _(none yet — Phase-1/2)_ | | | | | | | | | | | |

## Notes

- TED PDFs are gitignored by default — see `.gitignore`. Drop them into `data/samples/ted/` locally; the `INDEX.md` row + downloader script is the canonical reference.
- SIMAP dossiers stay in `data/samples/simap/` (also gitignored). Each entry must reference an explicit per-tender consent timestamp from `log.md`.
- Do not commit PDFs themselves to git, regardless of tier.
