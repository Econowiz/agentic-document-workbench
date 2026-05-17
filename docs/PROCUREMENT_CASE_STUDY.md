# Procurement Case Study

## Problem

Most document-AI demos stop after extraction. This procurement vertical keeps going: parse a real TED notice, validate a typed notice schema, route a questionable deadline through review, run a security scan, prepare a downstream action, require approval, execute once against a mock ERP, and leave an audit trail.

The demo is intentionally small and measurable. It uses TED notice `143002-2026`, a multi-lot Swissgrid call-for-tender, as the main workflow and checks the extraction/eval boundary against three committed TED XML fixtures.

## Demo Path

1. Open the workbench and click `New demo run`.
2. Inspect the three-lot Swissgrid notice, evidence snippets, and workflow graph.
3. Apply the deadline correction.
4. Prepare, approve, and execute the idempotent mock ERP action.
5. Open Audit to inspect review, security, authorization, and action events.
6. Open Evals to show the three-sample deterministic regression surface and provider comparison.

## Screenshots

![Workbench overview](assets/procurement/01-workbench-overview.png)

![Executed action state](assets/procurement/02-action-executed.png)

![Audit trail](assets/procurement/03-audit-trail.png)

![Evals and provider comparison](assets/procurement/04-evals-provider-comparison.png)

## What It Proves

- Real PDF parsing with PyMuPDF and cleanup.
- Typed Pydantic procurement schema with evidence.
- Human correction before action.
- Security scan and tool authorization gates.
- Idempotent mock action execution.
- Deterministic evals over three TED samples before model variability.
- Provider-vs-XML comparison that defaults to no-key `FakeProvider`.
- Optional Vertex Gemini smoke that passed locally against the same eval contract.

## Known Limits

- The ERP action is a mock adapter.
- The security scan is deterministic and narrow.
- Gemini is not required for the reviewer demo, Docker path, or CI.
- Auth, tenant isolation, async workers, legal workflow, and public deployment are intentionally deferred.
