# Reviewer Guide

This guide is the shortest path for evaluating the portfolio project without reading the whole repo first.

## Five-Minute Product Pass

1. Start the stack:

   ```bash
   cp .env.example .env
   docker compose up --build -d
   docker compose exec backend alembic upgrade head
   ```

2. Open `http://localhost:5173`.
3. On `Tender Queue`, open `TED 143002`.
4. Check the first procurement screen for:
   - estimated value, deadline, match score, and recommendation
   - deterministic supplier/product match
   - lots/positions table
5. Select `Place bid`, then run:
   - `Review positions`
   - `Prepare bid packet`
   - `Submit for approval`
   - `Send to ERP`
6. Inspect `Evidence`, `Bid packet`, `Trace`, and `Audit`.
7. Switch to `Legal`, open `BGer 4A_123/2025`, and check:
   - Regeste-led case view
   - grounded citations
   - related precedents
   - `Copy citation`
   - research packet
8. Open `Evals` and inspect:
   - procurement TED metrics
   - supplier top-match gate
   - legal Precision@3 / Recall@3 / citation grounding
   - provider comparison

## Engineering Signals To Verify

- Product judgment: procurement starts as a tender queue; legal starts as case search.
- Reliability: both domains expose evidence, review gates, audit events, and evals.
- Tool safety: action execution is gated by security scan, authorization, approval, and idempotency.
- Observability: local trace is always available; Langfuse export is optional and no-op by default.
- Scope control: Redis, pgvector retrieval, public deployment, auth, tenanting, and real downstream writes are explicitly deferred.

## Commands

```bash
cd backend
.venv/bin/pytest

cd ../frontend
pnpm typecheck
pnpm test -- --run
```

## Known Boundaries

This is a deterministic portfolio MVP, not a hosted production service. It does not claim broad procurement or legal-search accuracy. The evals are deliberately small and visible so the failure surface can be discussed honestly in an interview.
