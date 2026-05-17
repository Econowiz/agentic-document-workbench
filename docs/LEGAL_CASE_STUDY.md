# Legal Intelligence Case Study

## Problem

Legal AI demos often produce polished summaries without proving that citations are grounded. This vertical keeps the scope narrow: process one Swiss court decision into structured legal metadata, grounded citations, related precedents, and a research packet on the same run/audit shell used by procurement.

The sample is an OpenCaseLaw-style Swiss Federal Supreme Court fixture, `BGer 4A_123/2025`, focused on a public-procurement appeal. It is deterministic and no-key, so reviewers can inspect the product path without live legal-data credentials.

## Demo Path

1. Open the workbench and switch the domain toggle from `Procurement` to `Legal`.
2. Inspect the court, decision date, parties, legal basis, citations, and outcome.
3. Review the workflow: decision selected, parsed, metadata extracted, citations checked, precedents ranked, and research packet generated.
4. Inspect related precedents and why each precedent is relevant.
5. Open Audit to show citation-check and research-packet events.

## What It Proves

- The same run/audit/workbench shell can support a second domain.
- Legal metadata is represented as a typed schema, not loose prose.
- Citations are explicitly marked as grounded to evidence snippets.
- Related precedents are explainable with relevance scores and reasons.
- The research packet is a mock document-management payload, not a real filing or advice.

## Known Limits

- The legal sample is a committed realistic fixture, not live OpenCaseLaw ingestion.
- Related precedents are deterministic fixture data; no vector search or Precision@5 eval is implemented yet.
- The research packet is generated locally and is not written to a real document-management system.
- This is a portfolio proof of reusable workflow shape, not legal advice.
