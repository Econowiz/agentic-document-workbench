# Procurement Evals

The MVP eval surface is deterministic and no-key. It gives the portfolio demo a regression gate before model variability enters the flow.

## Gold Samples

Gold labels live in `data/gold/procurement_eval_gold.json` and cover three Tier-A TED samples. Predictions are extracted from the committed TED XML fixtures in `data/samples/ted/*.xml`, not copied from the gold labels.

- `143002-2026`: French Swissgrid multi-lot call notice.
- `143577-2026`: German call notice with BKP-style construction coding and a `2026-03-30` submission deadline.
- `146139-2026`: Italian award notice with weighted criteria and quantity prose. Award notices do not require a submission deadline in this eval.

## Metrics

- `schema_validity`: pass when at least 95% of evaluated samples pass all required checks.
- `required_field_completeness`: pass when the average required-field match is at least 90%. Call notices require a submission deadline; award notices do not.
- `evidence_count_per_run`: pass when every sample has at least two evidence snippets.

CI should fail if schema validity drops by more than 5 percentage points, required-field completeness drops by more than 10 percentage points, or evidence count falls below baseline minus 1.

## API And UI

`GET /api/evals/latest` returns the latest deterministic eval run. The frontend Evals tab renders the aggregate metrics and per-sample rows.
