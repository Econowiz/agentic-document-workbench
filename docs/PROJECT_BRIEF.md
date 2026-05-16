# Agentic Document-to-Action Workbench

Project brief and build guide

Last updated: 2026-05-16

## Handoff Summary

Build one serious portfolio project, not two separate projects:

> A production-style agentic document workflow system with one deep construction procurement implementation and one credible legal intelligence implementation.

The goal is to demonstrate transferable applied AI engineering without becoming generic. The system should prove that we can turn messy business documents into validated, observable, auditable AI workflows with human approval, evals, and safe tool/API execution.

If continuing this work in a new chat, treat this file as the source of truth. Do not restart the strategy discussion unless new research invalidates a core assumption.

## North Star

The project should make a technical reviewer think:

> This person can build applied AI systems that survive real documents, real failures, and real business constraints.

The demo should not feel like a chatbot, RAG tutorial, or prompt wrapper. It should feel like an internal AI operations console for high-value workflows.

## Capability Signals

This project is designed to demonstrate a broad applied AI capability set:

- Agentic workflow orchestration.
- Construction procurement AI: Scalera, SCAIT, and related tender/bid automation companies.
- Enterprise document automation: PEAX-style document processing and SME administration workflows.
- Legal AI/search: Omnilex, DeepJudge, and Swiss legal retrieval/document intelligence roles.
- Agentic security/governance: Lakera-style concerns around tool permissions, prompt injection, and auditability.

Important distinction:

- Named tools such as Langfuse, LangSmith, LangGraph, Claude, FastAPI, pgvector, Qdrant, or Azure are useful market signals, but they are not the market need.
- The durable market need is production-grade AI engineering: reliable workflow automation, retrieval over domain data, evaluation, observability, security, backend integration, human oversight, and measurable business impact.
- The project should therefore optimize for transferable capabilities first and tool familiarity second.
- In interviews, frame tools as deliberate choices made under constraints, not as the reason the project is valuable.

Common signals to prove:

- Stateful LangGraph-style workflow orchestration.
- Unstructured documents to structured schemas.
- Reliable tool and API calls.
- Evals, regression checks, and failure analysis.
- Human-in-the-loop review and correction.
- Observability and traceability.
- Security boundaries for agentic tool use.
- Product judgment, not just model usage.

## Strategic Decision

Build one repository with:

1. A shared workflow foundation.
2. A deep procurement implementation.
3. A credible legal implementation.
4. Separate case-study docs and demo paths for each domain.

Do not build two unrelated projects. Do not build a generic framework first.

Recommended implementation order:

1. Build the procurement vertical end to end.
2. Extract shared primitives only after the procurement flow works.
3. Add the legal vertical using the shared primitives.
4. Polish docs, evals, UI, traces, and domain-specific narratives.

This follows the "specific first, abstraction second" principle and avoids hasty abstractions.

## Non-Goals

Avoid these unless there is a clear reason later:

- Generic chatbot.
- Basic "chat with PDF" app.
- Single-pass extraction with no validation or retry path.
- Multi-agent theater where agents are names rather than useful workflow states.
- Tenant management, billing, teams, invites, or admin settings.
- Landing page or marketing site.
- A huge frontend before the workflow is credible.
- Claims like "94 percent accurate" unless measured on a documented eval set.
- Pretending OCDS/OpenTender is perfect bill-of-materials ground truth for PDFs.

## Product Concept

Working title:

> Agentic Document-to-Action Workbench

User-facing concept:

An operator uploads or selects a real-world document. The system runs a traceable AI workflow that extracts structured fields, validates them, retrieves supporting evidence, routes low-confidence outputs to human review, and then produces a safe downstream action.

Primary demo domains:

- Procurement: tender/invoice/procurement documents to bid draft and mock ERP/procurement API call.
- Legal: Swiss case-law documents to grounded legal summary, citation-backed retrieval, and case research packet.

## Core User Stories

Procurement:

- As an operations user, I can upload or select a Swiss tender document and see extracted tender metadata, lots, deadlines, buyer data, and line items.
- As a reviewer, I can inspect evidence for uncertain fields and correct them before execution.
- As an operator, I can approve a bid draft or ERP payload only after the system validates the data and tool permissions.
- As an engineer, I can inspect traces, eval results, failures, and audit events for each run.

Legal:

- As a legal researcher, I can select a Swiss court decision and see structured metadata such as parties, court, legal basis, citations, outcome, and decision date.
- As a researcher, I can retrieve related cases and see why each result is relevant.
- As an engineer, I can inspect retrieval metrics, citation grounding, latency, and failure cases.

## Suggested Stack

Backend:

- Python 3.12.
- FastAPI.
- Pydantic v2 for schemas.
- LangGraph for workflow orchestration.
- Postgres for runs, documents, audit events, checkpoints, and eval records.
- pgvector for initial retrieval storage, because Postgres is already in the stack.
- Redis plus a simple worker queue for async document processing.
- Langfuse for traces, scores, and observability.
- Docker Compose for local development.

PDF/document parsing:

- Do not choose the parser from theory.
- Before implementing extraction, test pdfplumber, PyMuPDF, and Docling on 3 to 5 real procurement documents.
- Pick the parser based on observed layout quality, table extraction, speed, dependency weight, and failure modes.
- Document the choice in docs/DECISIONS.md.

Deployment:

- Local Docker Compose is required.
- A live demo URL is strongly preferred for systems.
- Prefer a low-friction deployment target such as Google Cloud Run, Railway, Render, or Fly.io.
- Decide the initial deployment target before finalizing Docker Compose and environment config.
- Do not let deployment concerns distort the core architecture; keep services boring and portable.

Frontend:

- Next.js or Vite React with TypeScript.
- Tailwind CSS.
- shadcn/ui or similarly restrained component system.
- lucide-react icons.
- TanStack Query for API state.
- Tables, tabs, segmented controls, drawers, and compact charts.

Model/provider:

- Do not hardcode one vendor.
- Implement a provider interface.
- Include at least one working provider adapter.
- Claude support is valuable for Swiss-market relevance, but OpenAI support is also acceptable.
- Secrets must come from environment variables or Doppler, never source code.

## Repository Shape

Initial structure can be simple:

```text
agentic-document-workbench/
  backend/
    app/
      api/
      core/
        ingestion/
        extraction/
        retrieval/
        workflows/
        actions/
        evals/
        observability/
        security/
        audit/
      domains/
        procurement/
        legal/
      tests/
    pyproject.toml
  frontend/
    src/
      app/
      components/
      features/
        workbench/
        evals/
        audit/
      lib/
    package.json
  data/
    samples/
    gold/
  docs/
    ARCHITECTURE.md
    DECISIONS.md
    PROCUREMENT_CASE_STUDY.md
    LEGAL_CASE_STUDY.md
    SECURITY.md
    EVALS.md
  docker-compose.yml
  README.md
```

Keep the structure boring and navigable. Avoid a plugin architecture unless repeated needs emerge.

## Shared Workflow Lifecycle

The conceptual graph:

```text
ingest
  -> security_scan
  -> parse
  -> extract
  -> validate
  -> retrieve_evidence
  -> human_review if needed
  -> apply_correction if rejected
  -> retry_extract_or_validate
  -> prepare_action
  -> approval_gate
  -> execute_tool_or_api
  -> audit_log
  -> eval_score
```

Important branches:

- High-risk input security findings route to review before any model/tool execution.
- Schema error routes to retry with additional context.
- Low confidence routes to human review.
- Human reject routes back to extraction or validation with correction context.
- Tool authorization failure blocks execution and records a security event.
- API timeout retries with idempotency key.
- Final failure records dead-letter state with visible reason.

## Workflow State

Track explicit state. Example fields:

- run_id.
- domain.
- document_id.
- source_uri.
- parse_status.
- extracted_fields.
- validation_errors.
- evidence_refs.
- human_decision.
- correction_notes.
- prepared_action.
- approval_status.
- tool_authorization_status.
- api_execution_status.
- audit_event_ids.
- eval_scores.
- trace_url.
- cost_estimate.
- latency_ms.

The state should be serializable and recoverable.

## Domain Pack 1: Construction Procurement

This is the flagship vertical.

Primary story:

> A Swiss tender/procurement document is processed into structured data, matched against a supplier catalogue, reviewed by a human, and submitted to a mock ERP/procurement API.

Inputs:

- Selected SIMAP/OpenTender-style records.
- Tender PDFs or representative tender documents.
- Supplier/product catalogue sample data.
- Curated gold labels for a subset of fields.

Ground truth caveat:

- OpenTender/OCDS can provide partial structured ground truth for tender metadata, items, awards, categories, dates, and documents.
- It should not be treated as perfect bill-of-material extraction ground truth for every PDF.
- For line-item extraction, create a reviewed gold subset and document it clearly.

Procurement schema examples:

- tender_id.
- title.
- buyer.
- publication_date.
- submission_deadline.
- cpv_codes.
- lots.
- line_items.
- quantity.
- unit.
- estimated_value.
- currency.
- requirements.
- evidence_refs.

Action examples:

- Create bid draft.
- Create procurement record.
- Match supplier products.
- Submit mock ERP payload.
- Request human approval for high-value or low-confidence actions.

Procurement acceptance criteria:

- A real or realistic tender document can be processed end to end.
- Extracted fields show evidence references.
- At least one low-confidence field triggers review.
- Rejecting a field injects correction context and retries.
- Approved payload is sent to a mock API with idempotency key.
- Run appears in audit log and trace view.
- Eval report includes schema validity, selected field accuracy, and failure reasons.

## Domain Pack 2: Legal Intelligence

This is the secondary vertical.

Primary story:

> A Swiss court decision is processed into structured legal metadata, related precedent is retrieved, citations are grounded, and a research packet is generated.

Inputs:

- OpenCaseLaw-style Swiss court decisions.
- OpenCaseLaw Hugging Face dataset for bulk/offline access where useful.
- OpenCaseLaw REST API and MCP surface for programmatic access without scraping.
- Swiss Federal Supreme Court Dataset or similar machine-readable legal dataset.
- Curated legal queries for retrieval evaluation.

Legal schema examples:

- case_id.
- court.
- decision_date.
- language.
- parties.
- legal_basis.
- citations.
- outcome.
- case_type.
- summary.
- evidence_refs.

Action examples:

- Create legal research packet.
- Generate grounded case summary.
- Rank related precedents.
- Export structured JSON for a mock document management API.

Legal acceptance criteria:

- A real or realistic Swiss legal decision can be processed.
- Output includes extracted metadata and cited evidence.
- Related cases are ranked and explainable.
- Retrieval eval includes Precision@5 or similar metric.
- Hallucinated citations are caught or flagged.
- Legal run uses the same workbench UI but different schema and evidence panels.

## Evals Strategy

Evals are a first-class feature, not an afterthought.

Shared eval dimensions:

- Schema validity.
- Required-field completeness.
- Field-level correctness against gold data.
- Evidence grounding.
- Tool/action correctness.
- Human-review trigger correctness.
- Latency.
- Cost.
- Regression versus previous run.

Procurement evals:

- Metadata correctness against OpenTender/OCDS where reliable.
- Line-item correctness against curated gold labels.
- Supplier/product match quality.
- API payload validity.

Legal evals:

- Metadata correctness against structured legal datasets where available.
- Retrieval Precision@5 or nDCG.
- Citation validity.
- Summary grounding.

CI behavior:

- Run a small deterministic eval suite on pull requests.
- Fail CI if schema validity or critical retrieval/extraction thresholds regress.
- Store full eval history locally or in Postgres.
- Show trend charts in the UI.

Minimum Evals screen:

- Trend chart by run.
- Pass/fail count.
- Metric cards.
- Failure table with example, expected, actual, reason, and linked trace.
- Link from Workbench metric to relevant eval details.

## Security and Governance

Security is a visible project feature, but it should stay practical.

Threats to cover:

- Prompt injection inside uploaded documents.
- Tool call overreach.
- Unauthorized API writes.
- Duplicate submissions.
- Missing audit trail.
- Sensitive content accidentally sent to wrong tool.

Controls:

- Input security scan before extraction.
- Tool authorization check before any consequential action.
- Human approval gate for high-value or low-confidence actions.
- Idempotency keys for write actions.
- Immutable audit events.
- Red-team tests with malicious document text.
- Clear separation between retrieval context and action permissions.

Audit event examples:

- `Input security check passed: 0 high-risk patterns`.
- `Tool scope verified: ERP write blocked until approval`.
- `Human Review: Approved 2 corrected fields by reviewer`.
- `API action authorized after human approval`.
- `Mock ERP submission succeeded with idempotency key`.

## Observability

Each workflow run should have:

- run ID.
- trace URL.
- node-level timings.
- model calls and cost estimates.
- tool calls.
- validation failures.
- retry reasons.
- human review decision.
- final status.

Use Langfuse where practical. Do not rebuild a full tracing product inside the demo UI. Link out to traces and show the most important run-level details in the workbench.

Observability tool rationale:

- Swiss postings mostly ask for the capability: tracing, monitoring, evals, debugging, and production reliability.
- SCAIT explicitly lists Langfuse in its stack.
- Visium explicitly mentions LangSmith or similar, which means LangSmith is also market-relevant.
- Langfuse is still the recommended default here because it has an EU cloud region, is open source, and can be self-hosted for sensitive procurement/legal workflows.
- The interview point is not "Langfuse is always better"; it is "I chose an observability tool deliberately based on data sensitivity, deployment constraints, and local market fit."

Retrieval storage rationale:

- Start with pgvector because it keeps relational records, embeddings, audit-linked document chunks, and workflow data in one Postgres deployment.
- This reduces the number of services in the local demo and matches a founding-engineer preference for operational simplicity.
- A dedicated vector database can be introduced later only if scale, hybrid search quality, filtering, or latency requirements justify the extra service.

## UI Requirements

Design language:

- Operator console, not landing page.
- Swiss enterprise SaaS feel.
- Dense but readable.
- Light theme.
- Restrained colors.
- 8px border radius max.
- No decorative blobs, generic hero sections, or marketing copy.

Core screens:

1. Workbench: Procurement run.
2. Workbench: Legal run.
3. Evals. See the Evals Strategy section for the minimum screen spec.
4. Audit/Trace.

Main workbench layout:

- Left panel: document/source preview and metadata.
- Center panel: workflow graph/state timeline.
- Right panel: review/action panel.
- Bottom tabs: extracted JSON, retrieved evidence, API payload, audit events, trace.

Procurement workbench fields:

- Tender title.
- Buyer.
- Deadline.
- Lots.
- Line items.
- Estimated value.
- CPV/category.
- Supplier/product matches.
- ERP payload.

Legal workbench fields:

- Court.
- Parties.
- Decision date.
- Legal basis.
- Citations.
- Outcome.
- Related precedents.
- Research packet.

Required UI behavior:

- Domain toggle: Procurement / Legal.
- Run selector.
- Node states: pending, active, success, warning, failed, waiting for human.
- Reject routes back into retry path visually.
- Approval happens in the right panel, not inside the graph.
- Inferred values have evidence popovers or drawers.
- Metrics link to the Evals screen.
- Audit log includes human approval and security events.

Avoid:

- Project switcher.
- Duplicate approval buttons.
- Full admin/settings system.
- Dashboard vanity metrics unrelated to current run.

## Documentation Deliverables

README.md:

- Short pitch.
- Thesis paragraph explaining why this is not a chatbot.
- Demo screenshots.
- Quickstart.
- What the project proves.
- Links to procurement and legal case studies.

docs/ARCHITECTURE.md:

- System diagram.
- Workflow graph.
- Data flow.
- Persistence model.
- Failure and retry paths.

docs/DECISIONS.md:

- Why vertical-first.
- Why LangGraph.
- Why FastAPI.
- Why Langfuse.
- Why Langfuse over LangSmith.
- Why Postgres/checkpointing.
- Why pgvector over a dedicated vector store.
- Why provider abstraction.
- Why not a chatbot.

docs/PROCUREMENT_CASE_STUDY.md:

- Problem.
- Data.
- Workflow.
- Eval setup.
- Results.
- Failure cases.
- Screenshots.
- What it proves for procurement/construction AI roles.

docs/LEGAL_CASE_STUDY.md:

- Problem.
- Data.
- Workflow.
- Eval setup.
- Results.
- Failure cases.
- Screenshots.
- What it proves for legal AI roles.

docs/SECURITY.md:

- Threat model.
- Prompt injection tests.
- Tool authorization.
- Approval gates.
- Audit log.

docs/EVALS.md:

- Dataset structure.
- Metrics.
- CI thresholds.
- Regression policy.
- Known limitations.

## Application Positioning

Use the same project with different entry points.

Procurement/construction roles:

Lead with:

> Built an agentic tender-processing workflow that turns messy procurement documents into validated, reviewable business actions.

Emphasize:

- Tender extraction.
- Supplier/product matching.
- ERP payload.
- Human approval.
- Eval against partial ground truth and curated gold labels.
- Reliability and retries.

Legal AI roles:

Lead with:

> Built a legal intelligence implementation on the same workflow engine, with citation-grounded retrieval and evals over Swiss legal data.

Emphasize:

- Hybrid retrieval.
- Citation grounding.
- Precision@5.
- Multilingual documents.
- Case metadata extraction.
- Hallucination/citation checks.

Enterprise document automation roles:

Lead with:

> Built a reusable document automation system with evals, observability, auditability, and safe tool execution across two real domains.

Emphasize:

- Framework reuse.
- Human-in-the-loop.
- Security.
- Observability.
- Evals.
- Typed action interface.

## Build Plan

Realistic timing depends on available hours.

If full-time and already comfortable with the stack:

- 5 weeks is ambitious but possible for a polished MVP.
- 6 to 8 weeks is more realistic for a strong portfolio artifact.
- 8+ weeks is likely if the UI, evals, and docs are polished deeply.

Phase -1: Preflight decisions

- Write the README thesis paragraph before scaffolding.
- Download or collect 3 to 5 real SIMAP/OpenTender-style procurement documents.
- Open the documents manually and note language, layout, table structure, scan quality, and field availability.
- Draft the first procurement schema from the real documents, not assumptions.
- Run a parser bake-off on the sample documents: pdfplumber, PyMuPDF, and Docling.
- Lock pgvector as the initial vector store.
- Choose the initial deployment target, or explicitly defer live deployment with a reason.
- Record these choices in docs/DECISIONS.md.

Phase 0: Setup and skeleton

- Initialize backend and frontend.
- Add Docker Compose.
- Add env handling.
- Add basic run model and API health check.
- Add UI shell and navigation.

Phase 1: Procurement vertical MVP

- Ingest sample tender document.
- Parse document.
- Extract procurement schema.
- Validate required fields.
- Show workbench run UI.
- Add human review and correction.
- Send mock ERP payload.
- Record audit events.

Phase 2: Operational maturity

- Add Langfuse traces.
- Add retry and failure branches.
- Add idempotency key.
- Add security scan.
- Add eval runner.
- Add Evals screen.
- Add CI eval gate.

Phase 3: Legal vertical

- Ingest legal decision sample.
- Extract legal schema.
- Add legal retrieval corpus.
- Add citation/evidence display.
- Add legal metrics.
- Add legal workbench state.

Phase 4: Portfolio polish

- Write docs.
- Add screenshots.
- Add a 2-minute demo video.
- Add failure gallery.
- Add benchmark table.
- Create domain-specific README sections.
- Final review for claims, scope, and correctness.

Demo video script:

1. Select or upload a real procurement document.
2. Watch workflow nodes execute one by one.
3. Show one field triggering human review.
4. Approve or correct the field.
5. Show the retry or continuation path.
6. Execute the mock API call.
7. Open the audit log showing security scan, human action, and API execution.
8. End on the Evals screen with trend/failure evidence.

## Definition of Done

The project is portfolio-ready when:

- A reviewer can run it locally with Docker Compose.
- There is a procurement demo from document to mock API action.
- There is a legal demo from document to grounded research output.
- Both demos use the same core workflow concepts.
- Evals exist and are visible in the UI.
- At least one CI regression gate exists.
- Audit logs show security checks, human review, and API execution.
- The README clearly explains why this is not a chatbot.
- Case studies include real limitations and failure cases.
- All major claims are backed by measured results or clearly labeled as planned/future.

## Key Risks

Risk: The project becomes too generic.

Mitigation:

- Build procurement first.
- Only abstract after repeated patterns exist.
- Keep domain case studies front and center.

Risk: Both domains are shallow.

Mitigation:

- Make procurement the deep anchor.
- Keep legal narrower but credible.
- Do not add more domains.

Risk: Data ground truth is weaker than expected.

Mitigation:

- Use public structured data only where reliable.
- Create a curated gold subset.
- Document limitations.

Risk: UI work consumes too much time.

Mitigation:

- Build an operator console, not a SaaS product.
- Link to Langfuse instead of rebuilding tracing.
- Use standard component library patterns.

Risk: Evals become overcomplicated.

Mitigation:

- Start with schema validity and small gold sets.
- Add retrieval metrics after the main workflow works.
- Keep CI suite small and fast.

## Research References

Implementation and data references checked during planning:

- Scalera company/product pages: https://www.scalera.ai/en and https://www.scalera.ai/en/ueber-uns
- DeepJudge careers: https://www.deepjudge.ai/careers
- OpenTender/OCDS Switzerland registry: https://data.open-contracting.org/en/publication/91
- OpenCaseLaw methodology: https://opencaselaw.ch/methodology.html
- OpenCaseLaw MCP/API access: https://opencaselaw.ch/mcp/
- Swiss Federal Supreme Court Dataset: https://zenodo.org/records/13353736
- Langfuse data regions: https://langfuse.com/security/data-regions
- Langfuse deployment options: https://langfuse.com/docs/deployment/cloud
- pgvector project: https://github.com/pgvector/pgvector
- Check Point acquisition of Lakera: https://www.checkpoint.com/press-releases/check-point-acquires-lakera-to-deliver-end-to-end-ai-security-for-enterprises/

## Next Recommended Action

Start Phase 0 and Phase 1:

1. Create the backend/frontend skeleton.
2. Pick one procurement sample.
3. Implement the first end-to-end procurement run with mocked extraction if needed.
4. Replace mocked pieces with real model calls and evals incrementally.

Do not start with the legal vertical. Do not start with a generic framework. Get one real procurement run working first.
