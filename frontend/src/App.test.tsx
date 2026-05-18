import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";

const sampleRun = {
  id: "11111111-2222-4333-8444-555555555555",
  domain: "procurement",
  status: "waiting_for_human",
  created_at: "2026-05-17T08:00:00+02:00",
  current_step: "review",
  document_title:
    "TR1570, 220kV Muehleberg-St-Triphon, travaux de demontage et de montage pour l'assainissement de la ligne aerienne",
  operator_name: "Demo Operator",
  trace_url: null,
  document: {
    publication_number: "143002-2026",
    title:
      "TR1570, 220kV Muehleberg-St-Triphon, travaux de demontage et de montage pour l'assainissement de la ligne aerienne",
    source_path: "data/samples/ted/143002-2026.pdf",
    source_available: true,
    parser: "pymupdf+cleanup",
    page_count: 9,
    lot_count: 3,
  },
  workflow_steps: [
    { id: "uploaded", label: "Uploaded", state: "complete" },
    { id: "parsed", label: "Parsed", state: "complete" },
    { id: "normalized", label: "Normalized", state: "complete" },
    { id: "validated", label: "Validated", state: "complete" },
    { id: "review", label: "Review", state: "active" },
    { id: "security_scan", label: "Security Scan", state: "pending" },
    { id: "action", label: "Action", state: "pending" },
  ],
  extracted_notice: {
    buyer: {
      name: "Swissgrid AG - Engineering & Construction",
      city: "Aarau",
      is_utility: true,
    },
    project: {
      title: {
        FRA: "TR1570, 220kV Muehleberg-St-Triphon",
      },
      contract_nature: "works",
      procedure_type: "open",
      main_cpv: "45232210",
    },
    lots: [
      {
        id: "LOT-0001",
        title: { FRA: "Lot 1" },
        main_cpv: "45232210",
        submission_deadline_date: "2026-04-24",
        submission_deadline_time: "23:00:00+02:00",
        document_access_restricted: true,
        document_access_url: "https://www.simap.ch/fr/redirect?context=test",
      },
      {
        id: "LOT-0002",
        title: { FRA: "Lot 2" },
        main_cpv: "45232210",
        submission_deadline_date: "2026-04-24",
        submission_deadline_time: "23:00:00+02:00",
        document_access_restricted: true,
        document_access_url: "https://www.simap.ch/fr/redirect?context=test",
      },
      {
        id: "LOT-0003",
        title: { FRA: "Lot 3" },
        main_cpv: "45232210",
        submission_deadline_date: "2026-04-24",
        submission_deadline_time: "23:00:00+02:00",
        document_access_restricted: true,
        document_access_url: "https://www.simap.ch/fr/redirect?context=test",
      },
    ],
    validation: {
      schema_name: "procurement.notice.v1",
      schema_valid: true,
      provider: "fake",
      parser: "pymupdf+cleanup",
      source_available: true,
      pdf_page_count: 9,
    },
    display: {
      estimated_value: "CHF 4.8M",
      deadline_label: "24 Apr 2026",
      deadline_urgency: "Review window closed in sample data",
      category_label: "High-voltage line works",
      match_score: 86,
      recommended_action: "Place bid",
      review_status: "Positions need review",
      review_reasons: [
        "Three lots match grid-line construction and maintenance capability.",
        "Submission deadline wording needs operator confirmation before handoff.",
        "Restricted SIMAP documents must be checked before a bid packet is sent.",
      ],
      queue_note: "Deterministic TED fixture row for the portfolio demo.",
      lot_reviews: [
        {
          lot_id: "LOT-0001",
          review_state: "Needs review",
          evidence_count: 1,
          document_access_label: "Restricted SIMAP",
          supplier_matches: [
            {
              catalogue_ref: "GRID-HTLS-001",
              supplier_name: "Alpine Grid Services AG",
              product_label: "HTLS overhead-line installation crew",
              score: 97,
              matched_signals: ["CPV 45232210", "6 title keywords"],
              reason: "HTLS installation matches LOT-0001.",
            },
          ],
        },
        {
          lot_id: "LOT-0002",
          review_state: "Ready",
          evidence_count: 1,
          document_access_label: "Restricted SIMAP",
          supplier_matches: [
            {
              catalogue_ref: "GRID-HTLS-001",
              supplier_name: "Alpine Grid Services AG",
              product_label: "HTLS overhead-line installation crew",
              score: 95,
              matched_signals: ["CPV 45232210", "5 title keywords"],
              reason: "HTLS installation matches LOT-0002.",
            },
          ],
        },
        {
          lot_id: "LOT-0003",
          review_state: "Ready",
          evidence_count: 1,
          document_access_label: "Restricted SIMAP",
          supplier_matches: [
            {
              catalogue_ref: "GRID-ISO-002",
              supplier_name: "Helvetic Insulator Works",
              product_label: "Insulator-chain replacement package",
              score: 90,
              matched_signals: ["CPV 45232210", "4 title keywords"],
              reason: "Insulator replacement matches LOT-0003.",
            },
          ],
        },
      ],
    },
  },
  evidence: [
    {
      id: "ev-title",
      label: "Notice title and buyer",
      page: 1,
      text: "Nom officiel: Swissgrid AG - Engineering & Construction.",
    },
    {
      id: "ev-lots",
      label: "Multi-lot structure",
      page: 2,
      text: "The notice contains LOT-0001, LOT-0002 and LOT-0003.",
    },
    {
      id: "ev-access",
      label: "Restricted document access",
      page: 3,
      text: "SIMAP redirect URL is present.",
    },
  ],
  audit_events: [
    { id: "1", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "run.created", message: "created" },
    { id: "2", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "document.parsed", message: "parsed" },
    { id: "3", occurred_at: "2026-05-17T08:00:00+02:00", actor: "fake", event_type: "extraction.completed", message: "extracted" },
    { id: "4", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "schema.validated", message: "validated" },
    { id: "5", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "review.pending", message: "review" },
  ],
  action_payload: null,
} as any;

const createdRun = {
  ...sampleRun,
  id: "22222222-3333-4444-8555-666666666666",
  created_at: "2026-05-17T09:00:00+02:00",
  audit_events: sampleRun.audit_events.map((event: any) => ({
    ...event,
    id: `22222222-3333-4444-8555-666666666666-${event.event_type}`,
  })),
};

const legalRun = {
  id: "66666666-7777-4888-9999-aaaaaaaaaaaa",
  domain: "legal",
  status: "completed",
  created_at: "2026-05-17T08:00:00+02:00",
  current_step: "research_packet",
  document_title: "Procurement appeal research packet for BGer 4A_123/2025",
  operator_name: "Demo Operator",
  trace_url: null,
  document: {
    publication_number: "BGer 4A_123/2025",
    title: "Procurement appeal research packet for BGer 4A_123/2025",
    source_path: "data/samples/legal/bger_4a_123_2025.txt",
    source_available: false,
    parser: "fixture+citation-check",
    page_count: null,
    lot_count: 3,
  },
  workflow_steps: [
    { id: "selected", label: "Decision Selected", state: "complete" },
    { id: "parsed", label: "Decision Parsed", state: "complete" },
    { id: "metadata", label: "Metadata Extracted", state: "complete" },
    { id: "citations", label: "Citations Checked", state: "complete" },
    { id: "precedents", label: "Precedents Ranked", state: "complete" },
    { id: "research_packet", label: "Research Packet", state: "complete" },
  ],
  extracted_notice: {
    schema_name: "legal.decision.v1",
    case_id: "BGer 4A_123/2025",
    court: "Swiss Federal Supreme Court",
    chamber: "I. civil law division",
    decision_date: "2025-11-12",
    language: "DEU",
    parties: [
      { role: "Beschwerdefuehrerin", name: "Alpine Bau AG" },
      { role: "Beschwerdegegnerin", name: "Kantonale Vergabestelle Bern" },
    ],
    legal_basis: ["Art. 9 BV", "Art. 29 Abs. 2 BV", "Art. 53 IVoeB"],
    citations: [
      { id: "cit-1", citation: "BGE 141 III 28 E. 3.2.4", kind: "precedent", grounded: true, evidence_id: "ev-citation" },
      { id: "cit-2", citation: "BGE 143 III 65 E. 5.2", kind: "precedent", grounded: true, evidence_id: "ev-citation" },
      { id: "cit-3", citation: "Art. 53 IVoeB", kind: "statute", grounded: true, evidence_id: "ev-basis" },
    ],
    outcome: "Beschwerde abgewiesen; Zuschlagsentscheid bleibt bestehen.",
    case_type: "public procurement appeal",
    summary: "The court rejected a procurement appeal because the scoring method was documented.",
    display: {
      regeste:
        "Oeffentliche Beschaffung; gerichtliche Ueberpruefung der Bewertung qualitativer Zuschlagskriterien.",
      formatted_citation: "BGer 4A_123/2025, Urteil vom 12.11.2025, E. 3.2",
      citation_confidence: "3/3 citations grounded",
      recommended_action: "Prepare research packet",
      research_status: "Ready for precedent review",
    },
    related_precedents: [
      {
        case_id: "BGer 2C_698/2019",
        court: "Swiss Federal Supreme Court",
        decision_date: "2020-05-04",
        relevance_score: 0.88,
        reason: "Explains court restraint when reviewing procurement scoring discretion.",
        citation: "BGer 2C_698/2019 E. 4.3",
      },
      {
        case_id: "BGE 141 III 28",
        court: "Swiss Federal Supreme Court",
        decision_date: "2015-01-20",
        relevance_score: 0.82,
        reason: "Sets the grounding standard for arbitrariness review.",
        citation: "BGE 141 III 28 E. 3.2.4",
      },
    ],
    research_packet: {
      packet_id: "legal-packet-bger-4a-123-2025",
      title: "Procurement appeal research packet for BGer 4A_123/2025",
      key_questions: ["Was the award scoring sufficiently documented?"],
      grounded_summary: "The decision links award-criteria documentation and arbitrariness review.",
      citation_check_status: "all cited authorities grounded in evidence snippets",
      recommended_next_step: "Compare with BGer 2C_698/2019 before advising on an appeal strategy.",
    },
    evidence: [
      { id: "ev-metadata", label: "Court and decision metadata", page: 1, text: "Bundesgericht Urteil 4A_123/2025." },
      { id: "ev-basis", label: "Legal basis", page: 2, text: "Art. 9 BV and Art. 53 IVoeB." },
    ],
    validation: {
      schema_name: "legal.decision.v1",
      schema_valid: true,
      provider: "fake",
      parser: "fixture+citation-check",
      source_available: false,
      pdf_page_count: null,
    },
  },
  evidence: [
    { id: "ev-metadata", label: "Court and decision metadata", page: 1, text: "Bundesgericht Urteil 4A_123/2025." },
    { id: "ev-basis", label: "Legal basis", page: 2, text: "Art. 9 BV and Art. 53 IVoeB." },
  ],
  audit_events: [
    { id: "legal-1", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "run.created", message: "created" },
    { id: "legal-2", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "document.parsed", message: "parsed" },
    { id: "legal-3", occurred_at: "2026-05-17T08:00:00+02:00", actor: "fake", event_type: "extraction.completed", message: "extracted" },
    { id: "legal-4", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "citations.checked", message: "checked" },
    { id: "legal-5", occurred_at: "2026-05-17T08:00:00+02:00", actor: "system", event_type: "research_packet.created", message: "packet" },
  ],
  action_payload: {
    schema_name: "legal.research_packet.v1",
    status: "generated",
    adapter: "mock_document_api",
    case_id: "BGer 4A_123/2025",
    citation_count: 3,
    related_precedent_count: 2,
    packet: {
      packet_id: "legal-packet-bger-4a-123-2025",
      title: "Procurement appeal research packet for BGer 4A_123/2025",
      key_questions: ["Was the award scoring sufficiently documented?"],
      grounded_summary: "The decision links award-criteria documentation and arbitrariness review.",
      citation_check_status: "all cited authorities grounded in evidence snippets",
      recommended_next_step: "Compare with BGer 2C_698/2019 before advising on an appeal strategy.",
    },
  },
} as any;

const uploadedRun = {
  ...sampleRun,
  id: "33333333-4444-4555-8666-777777777777",
  created_at: "2026-05-17T10:00:00+02:00",
  document: {
    ...sampleRun.document,
    source_path: "data/uploads/33333333-4444-4555-8666-777777777777.pdf",
  },
  audit_events: sampleRun.audit_events.map((event: any) => ({
    ...event,
    id: `33333333-4444-4555-8666-777777777777-${event.event_type}`,
  })),
};

const correctedRun = {
  ...sampleRun,
  status: "ready_for_action",
  current_step: "action",
  workflow_steps: [
    { id: "uploaded", label: "Uploaded", state: "complete" },
    { id: "parsed", label: "Parsed", state: "complete" },
    { id: "normalized", label: "Normalized", state: "complete" },
    { id: "validated", label: "Validated", state: "complete" },
    { id: "review", label: "Review", state: "complete" },
    { id: "security_scan", label: "Security Scan", state: "active" },
    { id: "action", label: "Action", state: "pending" },
  ],
  extracted_notice: {
    ...sampleRun.extracted_notice,
    lots: sampleRun.extracted_notice.lots.map((lot: any) => ({
      ...lot,
      submission_deadline_time: "23:00:00 Europe/Zurich confirmed",
    })),
  },
  evidence: [
    ...sampleRun.evidence,
    {
      id: "ev-human-correction-4",
      label: "Human correction",
      page: 0,
      text: "Demo Operator corrected submission deadline time.",
    },
  ],
  audit_events: [
    ...sampleRun.audit_events,
    {
      id: `${sampleRun.id}-evt-human-correction-6`,
      occurred_at: "2026-05-17T10:30:00+02:00",
      actor: "Demo Operator",
      event_type: "human_review.correction_applied",
      message: "Reviewer corrected submission_deadline_time.",
    },
  ],
};

const preparedRun = {
  ...correctedRun,
  status: "action_prepared",
  workflow_steps: correctedRun.workflow_steps.map((step: any) =>
    step.id === "security_scan"
      ? { ...step, state: "complete" }
      : step.id === "action"
        ? { ...step, state: "active" }
        : step,
  ),
  action_payload: {
    status: "prepared",
    idempotency_key: "a".repeat(64),
    adapter: "mock_erp",
    publication_number: "143002-2026",
    lots: [
      { id: "LOT-0001", title: "Lot 1", main_cpv: "45232210" },
      { id: "LOT-0002", title: "Lot 2", main_cpv: "45232210" },
      { id: "LOT-0003", title: "Lot 3", main_cpv: "45232210" },
    ],
    security_scan: { status: "passed", findings: [] },
    approval: null,
    execution: null,
  },
  audit_events: [
    ...correctedRun.audit_events,
    {
      id: `${sampleRun.id}-evt-sec-pass-7`,
      occurred_at: "2026-05-17T10:31:00+02:00",
      actor: "system",
      event_type: "security.scan_passed",
      message: "scan passed",
    },
    {
      id: `${sampleRun.id}-evt-action-prepared-8`,
      occurred_at: "2026-05-17T10:31:00+02:00",
      actor: "Demo Operator",
      event_type: "action.prepared",
      message: "prepared",
    },
  ],
};

const approvedRun = {
  ...preparedRun,
  status: "action_approved",
  action_payload: {
    ...preparedRun.action_payload,
    status: "approved",
    approval: {
      approved_by: "Demo Operator",
      approved_at: "2026-05-17T10:32:00+02:00",
    },
  },
  audit_events: [
    ...preparedRun.audit_events,
    {
      id: `${sampleRun.id}-evt-action-approved-9`,
      occurred_at: "2026-05-17T10:32:00+02:00",
      actor: "Demo Operator",
      event_type: "action.approved",
      message: "approved",
    },
  ],
};

const executedRun = {
  ...approvedRun,
  status: "completed",
  current_step: "completed",
  workflow_steps: approvedRun.workflow_steps.map((step: any) =>
    step.id === "action" ? { ...step, state: "complete" } : step,
  ),
  action_payload: {
    ...approvedRun.action_payload,
    status: "executed",
    execution: {
      status: "succeeded",
      external_id: "MOCK-ERP-11111111",
      idempotent_replay: false,
    },
  },
  audit_events: [
    ...approvedRun.audit_events,
    {
      id: `${sampleRun.id}-evt-tool-pass-10`,
      occurred_at: "2026-05-17T10:33:00+02:00",
      actor: "system",
      event_type: "tool.authorization_passed",
      message: "authorized",
    },
    {
      id: `${sampleRun.id}-evt-action-executed-11`,
      occurred_at: "2026-05-17T10:33:00+02:00",
      actor: "Demo Operator",
      event_type: "action.executed",
      message: "executed",
    },
  ],
};

const evalRun = {
  id: "procurement-eval-baseline",
  created_at: "2026-05-17T10:00:00+02:00",
  status: "passed",
  metrics: [
    { name: "schema_validity", value: 1, threshold: 0.95, passed: true },
    { name: "required_field_completeness", value: 1, threshold: 0.9, passed: true },
    { name: "evidence_count_per_run", value: 2, threshold: 2, passed: true },
    { name: "supplier_top_match", value: 1, threshold: 1, passed: true },
  ],
  samples: [
    {
      publication_number: "143002-2026",
      language: "FRA",
      notice_type: "call",
      lot_count_expected: 3,
      lot_count_actual: 3,
      required_field_completeness: 1,
      deadline_match: true,
      notice_type_match: true,
      evidence_count: 3,
      supplier_match_passed: true,
      passed: true,
    },
    {
      publication_number: "143577-2026",
      language: "DEU",
      notice_type: "call",
      lot_count_expected: 1,
      lot_count_actual: 1,
      required_field_completeness: 1,
      deadline_match: true,
      notice_type_match: true,
      evidence_count: 2,
      passed: true,
    },
    {
      publication_number: "146139-2026",
      language: "ITA",
      notice_type: "award",
      lot_count_expected: 1,
      lot_count_actual: 1,
      required_field_completeness: 1,
      deadline_match: true,
      notice_type_match: true,
      evidence_count: 2,
      passed: true,
    },
  ],
};

const evalPredictionsByPublication: Record<string, {
  deadline_date: string | null;
  main_cpv: string;
}> = {
  "143002-2026": { deadline_date: "2026-04-24", main_cpv: "45232210" },
  "143577-2026": { deadline_date: "2026-03-30", main_cpv: "45421146" },
  "146139-2026": { deadline_date: null, main_cpv: "45000000" },
};

const evalComparison = {
  id: "procurement-eval-comparison-fake",
  created_at: "2026-05-17T10:01:00+02:00",
  baseline_provider: "ted_xml",
  candidate_provider: "fake",
  status: "passed",
  metrics: [
    { name: "schema_validity", value: 1, threshold: 0.95, passed: true },
    { name: "required_field_completeness", value: 1, threshold: 0.9, passed: true },
    { name: "evidence_count_per_run", value: 5, threshold: 2, passed: true },
  ],
  samples: evalRun.samples.map((sample) => ({
    publication_number: sample.publication_number,
    notice_type: sample.notice_type,
    baseline: {
      publication_number: sample.publication_number,
      language: sample.language,
      notice_type: sample.notice_type,
      lot_count: sample.lot_count_actual,
      deadline_date: evalPredictionsByPublication[sample.publication_number].deadline_date,
      main_cpv: evalPredictionsByPublication[sample.publication_number].main_cpv,
      evidence_count: sample.evidence_count,
    },
    candidate: {
      publication_number: sample.publication_number,
      language: sample.language,
      notice_type: sample.notice_type,
      lot_count: sample.lot_count_actual,
      deadline_date: evalPredictionsByPublication[sample.publication_number].deadline_date,
      main_cpv: evalPredictionsByPublication[sample.publication_number].main_cpv,
      evidence_count: sample.evidence_count,
    },
    field_matches: {
      publication_number: true,
      language: true,
      notice_type: true,
      lot_count: true,
      deadline_date: true,
      main_cpv: true,
    },
    required_field_completeness: 1,
    passed: true,
  })),
};

const legalEvalRun = {
  id: "legal-retrieval-eval-baseline",
  created_at: "2026-05-17T10:02:00+02:00",
  status: "passed",
  metrics: [
    { name: "precision_at_3", value: 0.778, threshold: 0.6, passed: true },
    { name: "recall_at_3", value: 1, threshold: 0.8, passed: true },
    { name: "citation_grounding_rate", value: 1, threshold: 0.95, passed: true },
  ],
  samples: [
    {
      query_id: "q-procurement-scoring",
      query: "public procurement scoring arbitrariness Art. 9 BV",
      expected_case_ids: ["BGer 4A_123/2025", "BGer 2C_698/2019", "BGE 141 III 28"],
      precision_at_3: 1,
      recall_at_3: 1,
      passed: true,
      retrieved_cases: [
        {
          case_id: "BGer 4A_123/2025",
          court: "Swiss Federal Supreme Court",
          score: 100,
          relevant: true,
          reason: "Matched legal terms.",
        },
        {
          case_id: "BGer 2C_698/2019",
          court: "Swiss Federal Supreme Court",
          score: 72,
          relevant: true,
          reason: "Matched legal terms.",
        },
      ],
    },
  ],
};

const runSummary = {
  id: sampleRun.id,
  domain: sampleRun.domain,
  status: sampleRun.status,
  created_at: sampleRun.created_at,
  current_step: sampleRun.current_step,
  document_title: sampleRun.document_title,
  operator_name: sampleRun.operator_name,
  publication_number: sampleRun.document.publication_number,
  lot_count: sampleRun.document.lot_count,
  audit_event_count: sampleRun.audit_events.length,
};

const createdRunSummary = {
  ...runSummary,
  id: createdRun.id,
  created_at: createdRun.created_at,
};

const legalRunSummary = {
  id: legalRun.id,
  domain: legalRun.domain,
  status: legalRun.status,
  created_at: legalRun.created_at,
  current_step: legalRun.current_step,
  document_title: legalRun.document_title,
  operator_name: legalRun.operator_name,
  publication_number: legalRun.document.publication_number,
  lot_count: legalRun.document.lot_count,
  audit_event_count: legalRun.audit_events.length,
};

const uploadedRunSummary = {
  ...runSummary,
  id: uploadedRun.id,
  created_at: uploadedRun.created_at,
};

const correctedRunSummary = {
  ...runSummary,
  status: correctedRun.status,
  current_step: correctedRun.current_step,
  audit_event_count: correctedRun.audit_events.length,
};

const executedRunSummary = {
  ...runSummary,
  status: executedRun.status,
  current_step: executedRun.current_step,
  audit_event_count: executedRun.audit_events.length,
};

describe("App", () => {
  beforeEach(() => {
    let runSummaries = [runSummary];
    let selectedSampleRun = sampleRun;

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (url.endsWith("/health")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                status: "ok",
                app_name: "Agentic Document-to-Action Workbench",
                environment: "local",
                model_provider: "fake",
                timestamp: new Date().toISOString(),
              }),
          });
        }
        if (url.endsWith("/api/evals/latest")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(evalRun),
          });
        }
        if (url.endsWith("/api/evals/model-comparison?provider=fake")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(evalComparison),
          });
        }
        if (url.endsWith("/api/evals/legal/latest")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(legalEvalRun),
          });
        }
        if (url.endsWith("/api/runs") && init?.method === "POST") {
          runSummaries = [createdRunSummary, runSummary];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(createdRun),
          });
        }
        if (url.endsWith("/api/runs/legal") && init?.method === "POST") {
          runSummaries = [legalRunSummary, runSummary];
          selectedSampleRun = legalRun;
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(legalRun),
          });
        }
        if (url.endsWith("/api/runs/legal/sample")) {
          runSummaries = [legalRunSummary, runSummary];
          selectedSampleRun = legalRun;
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(legalRun),
          });
        }
        if (url.endsWith("/api/runs/upload") && init?.method === "POST") {
          runSummaries = [uploadedRunSummary, runSummary];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(uploadedRun),
          });
        }
        if (url.endsWith(`/api/runs/${sampleRun.id}/review/correction`) && init?.method === "POST") {
          selectedSampleRun = correctedRun;
          runSummaries = [correctedRunSummary];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(correctedRun),
          });
        }
        if (url.endsWith(`/api/runs/${sampleRun.id}/action/prepare`) && init?.method === "POST") {
          selectedSampleRun = preparedRun;
          runSummaries = [{ ...correctedRunSummary, status: preparedRun.status, audit_event_count: preparedRun.audit_events.length }];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(preparedRun),
          });
        }
        if (url.endsWith(`/api/runs/${sampleRun.id}/action/approve`) && init?.method === "POST") {
          selectedSampleRun = approvedRun;
          runSummaries = [{ ...correctedRunSummary, status: approvedRun.status, audit_event_count: approvedRun.audit_events.length }];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(approvedRun),
          });
        }
        if (url.endsWith(`/api/runs/${sampleRun.id}/action/execute`) && init?.method === "POST") {
          selectedSampleRun = executedRun;
          runSummaries = [executedRunSummary];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(executedRun),
          });
        }
        if (url.endsWith("/api/runs")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(runSummaries),
          });
        }
        if (url.endsWith(`/api/runs/${sampleRun.id}`)) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(selectedSampleRun),
          });
        }
        if (url.endsWith(`/api/runs/${createdRun.id}`)) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(createdRun),
          });
        }
        if (url.endsWith(`/api/runs/${uploadedRun.id}`)) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(uploadedRun),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(sampleRun),
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the deterministic TED multi-lot run", async () => {
    render(<App />);

    expect(screen.getByText("Agentic Workbench")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Procurement/i })).toBeInTheDocument();
    expect(await screen.findByText("API online")).toBeInTheDocument();
    expect((await screen.findAllByText("Tender Queue")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText("Active tender review queue")).toBeInTheDocument();
    expect(await screen.findByText("Swissgrid AG - Engineering & Construction")).toBeInTheDocument();
    expect((await screen.findAllByText("CHF 4.8M")).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText("86%")).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText("Alpine Grid")).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText("Place bid")).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Open Swissgrid tender" }));

    expect(await screen.findByText("Active tender")).toBeInTheDocument();
    expect(await screen.findByText("Lots and positions")).toBeInTheDocument();
    expect((await screen.findAllByText("Alpine Grid Services AG")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText("Review positions")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Pass" })).toBeInTheDocument();
  });

  it("renders persisted runs and audit navigation", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Runs" }));

    expect(await screen.findByText("Persisted runs")).toBeInTheDocument();
    expect(screen.getByText("143002-2026")).toBeInTheDocument();
    expect(screen.getByText("waiting for human")).toBeInTheDocument();
    expect(screen.getAllByText("5 events").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Audit" }));

    expect((await screen.findAllByText("Audit trail")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("schema.validated")).toBeInTheDocument();
    expect(screen.getByText("review.pending")).toBeInTheDocument();
    expect(screen.getAllByText("5 events").length).toBeGreaterThanOrEqual(1);
  });

  it("creates a new fixture-backed demo run and refreshes history", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New sample tender" }));

    expect(await screen.findByText("Active tender")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Runs" }));

    expect(await screen.findByText("22222222 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getByText("11111111 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getAllByText("143002-2026")).toHaveLength(2);
  });

  it("switches to the legal vertical and renders case search plus active case research", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Legal" }));

    expect((await screen.findAllByText("Case Search")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText("Swiss case-law research")).toBeInTheDocument();
    expect(await screen.findByLabelText("Search Swiss case law")).toBeInTheDocument();
    expect(await screen.findByText("BGer 4A_123/2025")).toBeInTheDocument();
    expect((await screen.findAllByText("Swiss Federal Supreme Court")).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText("3/3 citations grounded")).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: /BGer 4A_123\/2025/ }));

    expect(await screen.findByText("Active case")).toBeInTheDocument();
    expect(await screen.findByText("Regeste")).toBeInTheDocument();
    expect(await screen.findByText(/Oeffentliche Beschaffung/)).toBeInTheDocument();
    expect(await screen.findByText("Find precedents")).toBeInTheDocument();
    expect(await screen.findByText("Check citations")).toBeInTheDocument();
    expect((await screen.findAllByText("Prepare research packet")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText("Copy citation")).toBeInTheDocument();
    expect(await screen.findByText("Related precedents")).toBeInTheDocument();
    expect(await screen.findByText("BGer 2C_698/2019")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Check citations" }));
    expect((await screen.findAllByText("BGE 141 III 28 E. 3.2.4")).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Prepare research packet" }));
    expect(await screen.findByText("Compare with BGer 2C_698/2019 before advising on an appeal strategy.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Trace 6/6" }));
    expect(await screen.findByText("Current stage: research packet")).toBeInTheDocument();
    expect(await screen.findByText("Local trace only")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Audit 5" }));

    expect(await screen.findByText(/citations\.checked/)).toBeInTheDocument();
    expect(await screen.findByText(/research_packet\.created/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Procurement" }));
    expect((await screen.findAllByText("Tender Queue")).length).toBeGreaterThanOrEqual(1);
  });

  it("uploads a PDF and refreshes history", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    const uploadInput = screen.getByLabelText("Upload procurement PDF");
    const file = new File(["%PDF-1.7 uploaded"], "143002-2026.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(uploadInput, { target: { files: [file] } });

    expect(await screen.findByText("Active tender")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Runs" }));

    expect(await screen.findByText("33333333 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getByText("11111111 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getAllByText("143002-2026")).toHaveLength(2);
  });

  it("applies a human deadline correction and shows the audit event", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open Swissgrid tender" }));
    expect(await screen.findByText("Positions need review")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Review positions" }));

    expect(await screen.findByText("Positions reviewed")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Audit" }));

    expect(await screen.findByText("human_review.correction_applied")).toBeInTheDocument();
    expect(screen.getAllByText("6 events").length).toBeGreaterThanOrEqual(1);
  });

  it("prepares approves and executes the mock ERP action", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open Swissgrid tender" }));
    fireEvent.click(screen.getByRole("button", { name: "Place bid" }));
    fireEvent.click(screen.getByRole("button", { name: "Review positions" }));
    expect(await screen.findByText("Positions reviewed")).toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "Prepare bid packet" }));
    expect((await screen.findAllByText("payload ready")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText(/Idempotency aaaaaaaaaaaa/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));
    expect((await screen.findAllByText("approved")).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Send to ERP" }));
    expect((await screen.findAllByText("sent")).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: /Trace/ }));
    expect(await screen.findByText("Current stage: sent to ERP")).toBeInTheDocument();
    expect(await screen.findByText("Local trace only")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Audit" }));

    expect(await screen.findByText("tool.authorization_passed")).toBeInTheDocument();
    expect(await screen.findByText("action.executed")).toBeInTheDocument();
    expect(screen.getAllByText("11 events").length).toBeGreaterThanOrEqual(1);
  });

  it("renders deterministic procurement evals", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Evals" }));

    expect(await screen.findByText("3 TED notices")).toBeInTheDocument();
    expect(screen.getByText("143577-2026")).toBeInTheDocument();
    expect(screen.getByText("146139-2026")).toBeInTheDocument();
    expect(screen.getAllByText("schema validity").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("supplier top match")).toBeInTheDocument();
    expect(screen.getByText("fake candidate vs ted_xml baseline")).toBeInTheDocument();
    expect(screen.getByText("143002-2026: match")).toBeInTheDocument();
    expect(screen.getByText("Legal retrieval and citation gate")).toBeInTheDocument();
    expect(screen.getByText("precision at 3")).toBeInTheDocument();
    expect(screen.getByText("public procurement scoring arbitrariness Art. 9 BV")).toBeInTheDocument();
  });
});
