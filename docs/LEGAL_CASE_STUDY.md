# Legal Intelligence Case Study

## Problem

Legal AI demos often produce polished summaries without proving that citations are grounded or retrieval is measurable. This vertical keeps the scope narrow: a Swiss court decision is turned into structured legal metadata, grounded citations, related precedents, a copy-ready citation, and a research packet on the same run/audit shell used by procurement.

The sample is an OpenCaseLaw-style Swiss Federal Supreme Court fixture, `BGer 4A_123/2025`, focused on a public-procurement appeal. It is deterministic and no-key, so reviewers can inspect the product path without live legal-data credentials.

## Product Path

1. Start in `Legal` mode on `Case Search`.
2. Search/intake shows the real fixture row plus clearly labeled deterministic demo context rows.
3. Open `BGer 4A_123/2025`.
4. Read the hero metadata and the court-style German `Regeste`, which is the primary research object in the active case view.
5. Inspect parties, legal basis, grounded citations, and related precedents with relevance reasons.
6. Use `Find precedents`, `Check citations`, `Prepare research packet`, and `Copy citation`.
7. Open `Citations`, `Evidence`, `Research packet`, `Trace`, and `Audit` to verify grounding and execution history.
8. Open `Evals` to inspect the small real legal retrieval gate over the committed case-law mini-corpus.

## Screenshots

![Legal case search](assets/legal/01-case-search.png)

![Regeste-led active case](assets/legal/02-active-case.png)

![Legal research packet](assets/legal/03-research-packet.png)

![Legal audit trail](assets/legal/04-audit-trail.png)

## What It Proves

- The same application shell can support a second domain without becoming a generic pipeline viewer.
- Legal metadata is represented as a typed schema, not loose prose.
- The `Regeste` is treated as the thing lawyers read first, while engineering trace moves one layer deeper.
- Citations are explicitly marked as grounded to evidence snippets.
- Related precedents are explainable with relevance scores and reasons.
- Retrieval quality is measured with Precision@3, Recall@3, and citation grounding over a committed Swiss legal mini-corpus.
- The research packet is a mock document-management payload, not a real filing or advice.

## Known Limits

- The legal sample is a committed realistic fixture, not live OpenCaseLaw ingestion.
- Related precedents are deterministic fixture data; retrieval evals are real but intentionally tiny.
- There is no live OpenCaseLaw retrieval, hybrid search, or legal vector index yet.
- `Copy citation` is browser clipboard behavior only.
- The research packet is generated locally and is not written to a real document-management system.
- This is a portfolio proof of reusable workflow shape, not legal advice.
