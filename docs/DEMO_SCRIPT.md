# Demo Script

## Two-Minute Walkthrough

Start with the thesis: this is not a chat-with-PDF demo. It is an operator console for turning messy business documents into validated, reviewable, auditable workflow outputs.

Open the local UI and click `New demo run`. The run loads TED `143002-2026`, a three-lot Swissgrid call-for-tender. Point out the document panel, workflow graph, extracted schema status, evidence snippets, and the disabled action gate.

Apply the deadline correction. This is the human-in-the-loop moment: the system has extracted the notice, but the operator confirms the risky deadline before any downstream action is allowed.

Prepare, approve, and execute the mock ERP payload. The action path proves the production concerns that extraction demos usually skip: deterministic security scan, explicit tool authorization, human approval, and idempotent execution.

Open `Audit`. Show that the run records creation, parsing, extraction, validation, review correction, security scan, action preparation, approval, authorization, and execution events.

Open `Evals`. Show the three TED samples, the XML-derived baseline, and the no-key provider comparison. The claim is measured: the current eval gate passes on three curated notices, and broader accuracy is not claimed.

Switch the domain toggle to `Legal`. Show the Swiss court decision path: metadata, legal basis, grounded citations, related precedents, research packet, and audit events. Frame it honestly as a narrow second vertical proving reuse of the same workflow shell, not a full legal-search product.

Close with the boundary: the public demo and CI use `FakeProvider`, so reviewers can run everything without secrets. Gemini is available as an optional local Vertex AI smoke path through Application Default Credentials, documented in `docs/EVALS.md`.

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
