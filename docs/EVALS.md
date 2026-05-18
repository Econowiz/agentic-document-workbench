# Evals

The MVP eval surface is deterministic and no-key. It gives the portfolio demo regression gates before model variability enters the flow.

## Procurement Gold Samples

Gold labels live in `data/gold/procurement_eval_gold.json` and cover three Tier-A TED samples. Predictions are extracted from the committed TED XML fixtures in `data/samples/ted/*.xml`, not copied from the gold labels.

- `143002-2026`: French Swissgrid multi-lot call notice.
- `143577-2026`: German call notice with BKP-style construction coding and a `2026-03-30` submission deadline.
- `146139-2026`: Italian award notice with weighted criteria and quantity prose. Award notices do not require a submission deadline in this eval.

## Procurement Metrics

- `schema_validity`: pass when at least 95% of evaluated samples pass all required checks.
- `required_field_completeness`: pass when the average required-field match is at least 90%. Call notices require a submission deadline; award notices do not.
- `evidence_count_per_run`: pass when every sample has at least two evidence snippets.
- `supplier_top_match`: pass when the Swissgrid lots resolve to the expected deterministic supplier catalogue entries.

CI should fail if schema validity drops by more than 5 percentage points, required-field completeness drops by more than 10 percentage points, or evidence count falls below baseline minus 1.

Supplier matching uses `data/gold/supplier_catalogue.json`. It is deterministic and explainable: CPV overlap, title keywords, and category fit determine the score. It is not an embedding or model-generated match score.

## Legal Retrieval Metrics

Legal retrieval evals live in `data/gold/legal_retrieval_gold.json`. The corpus is intentionally small: it includes the demo case, the related precedents shown in the UI, and distractor cases from other legal areas. This is enough to prove retrieval evaluation mechanics without claiming full legal-search coverage.

- `precision_at_3`: pass when the average top-three precision is at least 0.60.
- `recall_at_3`: pass when the average top-three recall is at least 0.80.
- `citation_grounding_rate`: pass when at least 95% of corpus citations are marked grounded.

Retrieval is deterministic lexical scoring over case ID, legal basis, case type, summary/regeste-like text, and citations. pgvector or hybrid search remains future work.

## API And UI

`GET /api/evals/latest` returns the latest deterministic XML-baseline eval run. The frontend Evals tab renders the aggregate metrics and per-sample rows.

`GET /api/evals/legal/latest` returns the latest legal retrieval eval run. The frontend Evals tab renders retrieval metrics and query-level expected-vs-retrieved rows.

`GET /api/evals/model-comparison?provider=fake` compares a provider candidate against the XML baseline using the same gold sample list. The default no-key comparison uses `FakeProvider`, which returns XML-derived compact predictions through the same `ModelProvider` contract used by Gemini. This proves the provider/eval boundary without requiring credentials or letting a model call define the baseline.

For a live model smoke, call the same endpoint with `provider=gemini` after configuring the Gemini environment. Missing Gemini dependencies or credentials return a `409` with the configuration error instead of silently falling back to fake output.

## Live Gemini Smoke

The public demo and CI stay no-key. Live Gemini is an optional local proof path using Vertex AI and Google ADC.

```bash
export GEMINI_PROJECT_ID=project-ce0fc278-b0f8-4278-a1a

gcloud auth application-default login
gcloud config set project "$GEMINI_PROJECT_ID"
gcloud auth application-default set-quota-project "$GEMINI_PROJECT_ID"

cd backend
MODEL_PROVIDER=gemini \
GEMINI_API_SURFACE=vertex \
GEMINI_PROJECT_ID="$GEMINI_PROJECT_ID" \
GEMINI_LOCATION=europe-west4 \
GEMINI_MODEL=gemini-2.5-flash \
.venv/bin/python scripts/smoke_gemini_eval.py
```

The smoke script prints only provider, status, metrics, and publication numbers. It does not print tokens, credential paths, request payloads, or model text. Docker remains no-key by default unless local credentials are mounted deliberately outside git.

Vertex AI must be enabled on the Google Cloud project, and the project must have billing enabled. If either condition is missing, the smoke exits with a configuration error instead of falling back to fake output.

The current local smoke project is `project-ce0fc278-b0f8-4278-a1a` ("My First Project"). This is a local operator setting, not a committed credential.
