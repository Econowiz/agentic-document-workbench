# Procurement Case Study

## Problem

Most document-AI demos stop after extraction. This procurement vertical keeps going: queue a tender, parse a real TED notice, validate a typed notice schema, match lots against a small supplier catalogue, route questionable positions through review, run a security scan, prepare a bid packet, require approval, execute once against a mock ERP, and leave an audit trail.

The demo is intentionally small and measurable. It uses TED notice `143002-2026`, a multi-lot Swissgrid call-for-tender, as the main workflow and checks the extraction/eval boundary against three committed TED XML fixtures.

## Demo Path

1. Open the workbench on `Tender Queue`.
2. Open the Swissgrid tender and inspect estimated value, deadline, match score, top supplier match, recommendation, and the lots/positions table.
3. Select `Place bid`, then `Review positions`.
4. Prepare the bid packet, submit it for approval, and send the idempotent mock ERP handoff.
5. Inspect `Evidence`, `Bid packet`, `Trace`, and `Audit`.
6. Open Evals to show the three-sample deterministic regression surface, supplier top-match gate, and provider comparison.

## Screenshots

![Workbench overview](assets/procurement/01-workbench-overview.png)

![Executed action state](assets/procurement/02-action-executed.png)

![Audit trail](assets/procurement/03-audit-trail.png)

![Evals and provider comparison](assets/procurement/04-evals-provider-comparison.png)

## What It Proves

- Real PDF parsing with PyMuPDF and cleanup.
- Typed Pydantic procurement schema with evidence.
- Deterministic supplier/product matching with explainable CPV, keyword, and category signals.
- Human review before action.
- Security scan and tool authorization gates.
- Idempotent mock action execution.
- Deterministic evals over three TED samples plus a supplier top-match gate before model variability.
- Provider-vs-XML comparison that defaults to no-key `FakeProvider`.
- Optional Vertex Gemini smoke that passed locally against the same eval contract.

## Known Limits

- The ERP action is a mock adapter.
- The security scan is deterministic and narrow.
- Supplier matching uses a committed demo catalogue, not live supplier inventory or embeddings.
- Gemini is not required for the reviewer demo, Docker path, or CI.
- Auth, tenant isolation, async workers, live supplier inventory, and public deployment are intentionally deferred.
