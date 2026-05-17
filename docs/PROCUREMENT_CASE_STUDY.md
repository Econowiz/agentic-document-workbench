# Procurement Case Study

## Problem

Most document-AI demos stop after extraction. This procurement vertical keeps going: parse a real TED notice, validate a typed notice schema, route a questionable deadline through review, prepare a downstream action, require approval, execute once against a mock ERP, and leave an audit trail.

## Demo Path

1. Open the workbench and load the deterministic TED `143002-2026` run.
2. Inspect the three-lot Swissgrid notice, evidence snippets, and workflow graph.
3. Apply the deadline correction.
4. Prepare, approve, and execute the mock ERP action.
5. Open Audit to inspect security, authorization, and action events.
6. Open Evals to show the three-sample deterministic regression surface.

## What It Proves

- Real PDF parsing with PyMuPDF and cleanup.
- Typed Pydantic procurement schema with evidence.
- Human correction before action.
- Security scan and tool authorization gates.
- Idempotent mock action execution.
- Deterministic evals before model variability.
- FakeProvider no-key demo path plus opt-in Gemini adapter.

## Known Limits

- The ERP action is a mock adapter.
- The security scan is deterministic and narrow.
- Gemini is wired but not required for local verification.
- Auth, tenant isolation, async workers, and public deployment are intentionally deferred.
