# Demo Script

## Two-Minute Walkthrough

Start with the thesis: this is not a chat-with-PDF demo. It is an operator console for turning messy business documents into validated, reviewable, auditable workflow outputs.

Open the local UI on `Tender Queue`. The first screen should read like procurement review software: authority, tender title, deadline, estimated value, category, match score, review status, and recommendation. Open the Swissgrid tender, TED `143002-2026`.

Point out the hero numbers: estimated value, deadline, match score, top supplier match, and recommendation. Then show the lots/positions table and the deterministic supplier catalogue match per lot. The trace exists, but it lives in the `Trace` tab because the product surface is for a procurement operator first.

Choose `Place bid`, then `Review positions`. This is the human-in-the-loop moment: the system has extracted the notice, but the operator reviews the risky positions before any downstream handoff is allowed.

Prepare the bid packet, submit it for approval, and send it to the mock ERP. The action path proves the production concerns that extraction demos usually skip: deterministic security scan, explicit tool authorization, human approval, and idempotent execution.

Open `Evidence`, `Bid packet`, `Trace`, and `Audit`. Show that the run records creation, parsing, extraction, validation, review correction, security scan, action preparation, approval, authorization, and execution events.

Open `Evals`. Show the three TED samples, the XML-derived baseline, the supplier top-match gate, and the no-key provider comparison. The claim is measured: the current eval gate passes on three curated notices and one deterministic supplier catalogue check; broader accuracy is not claimed.

Switch the domain toggle to `Legal`. The first screen should now read like legal research software: a `Case Search` intake bar, the real `BGer 4A_123/2025` fixture row, and clearly labeled deterministic context rows. Open the real case.

Lead with the `Regeste`. This is the legal equivalent of the tender hero numbers: it is the court-style topical summary a lawyer reads before drilling into metadata. Then show parties, legal basis, grounded citations, and related precedents.

Use the four legal actions: `Find precedents`, `Check citations`, `Prepare research packet`, and `Copy citation`. Open `Citations`, `Evidence`, `Research packet`, `Trace`, and `Audit`. Then return to `Evals` and show the Legal retrieval gate: Precision@3, Recall@3, citation grounding, and query-level expected-vs-retrieved cases. Frame it honestly as a narrow second vertical proving reuse of the same workflow shell, not live OpenCaseLaw retrieval or legal advice.

Close with the boundary: the public demo and CI use `FakeProvider`, so reviewers can run everything without secrets. Gemini is available as an optional local Vertex AI smoke path through Application Default Credentials, and Langfuse tracing is available only when enabled through environment variables. Redis is deliberately reserved as the future async boundary; the reviewer demo remains synchronous and reproducible.

## Commands

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec backend alembic upgrade head
```

Open `http://localhost:5173`, then follow the walkthrough above.

Local checks:

```bash
cd backend
.venv/bin/pytest

cd ../frontend
pnpm typecheck
pnpm test -- --run
```

Optional live Gemini smoke stays local and no-key for the app itself. Use the Vertex ADC command in `docs/EVALS.md` only when a configured Google Cloud project is available.
