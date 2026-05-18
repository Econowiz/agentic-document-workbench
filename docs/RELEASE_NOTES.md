# Release Notes

## Portfolio MVP v1

This release packages the two-domain local demo for reviewer evaluation.

## Capabilities

- Procurement tender queue over TED `143002-2026`.
- Three-lot Swissgrid review flow with deterministic supplier/product catalogue matching.
- Human review, bid packet preparation, approval, idempotent mock ERP handoff, audit trail, and local trace.
- Legal case search over `BGer 4A_123/2025`.
- Regeste-led case view with grounded citations, related precedents, copy-ready citation, research packet, audit trail, and local trace.
- Procurement evals over three TED samples, supplier top-match gate, legal retrieval mini-corpus, and provider comparison.
- Optional Gemini smoke through Vertex AI and optional Langfuse trace export through environment variables.

## Verification Commands

```bash
cd backend
.venv/bin/pytest

cd ../frontend
pnpm typecheck
pnpm test -- --run

cd ..
docker compose down --remove-orphans
docker compose up -d --build
docker compose exec backend alembic upgrade head
```

Browser smoke:

1. Procurement: `Tender Queue` -> `TED 143002` -> supplier matches -> review positions -> prepare -> submit for approval -> send to ERP -> audit.
2. Legal: `Case Search` -> `BGer 4A_123/2025` -> Regeste -> citations -> research packet -> audit.
3. Evals: procurement metrics, supplier match gate, legal retrieval metrics, provider comparison.
4. Trace: local trace visible; Langfuse link absent unless configured.

## Optional Proof Paths

- Gemini: run the Vertex ADC smoke command in `docs/EVALS.md`.
- Langfuse: set `LANGFUSE_ENABLED=true`, `LANGFUSE_HOST`, `LANGFUSE_PUBLIC_KEY`, and `LANGFUSE_SECRET_KEY`.

Both remain optional. The reviewer demo, Docker path, and tests do not require model keys or tracing keys.

## Known Limits

- Mock ERP/document-management actions only.
- Small deterministic supplier catalogue; no live supplier inventory.
- Small legal retrieval mini-corpus; no full OpenCaseLaw ingestion or vector search.
- Redis is present as the future async boundary, but execution is synchronous for reviewer reproducibility.
- No auth, tenanting, public deployment, or real downstream writes.
