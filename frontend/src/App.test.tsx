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
};

const createdRun = {
  ...sampleRun,
  id: "22222222-3333-4444-8555-666666666666",
  created_at: "2026-05-17T09:00:00+02:00",
  audit_events: sampleRun.audit_events.map((event) => ({
    ...event,
    id: `22222222-3333-4444-8555-666666666666-${event.event_type}`,
  })),
};

const uploadedRun = {
  ...sampleRun,
  id: "33333333-4444-4555-8666-777777777777",
  created_at: "2026-05-17T10:00:00+02:00",
  document: {
    ...sampleRun.document,
    source_path: "data/uploads/33333333-4444-4555-8666-777777777777.pdf",
  },
  audit_events: sampleRun.audit_events.map((event) => ({
    ...event,
    id: `33333333-4444-4555-8666-777777777777-${event.event_type}`,
  })),
};

const correctedRun = {
  ...sampleRun,
  current_step: "action",
  workflow_steps: [
    { id: "uploaded", label: "Uploaded", state: "complete" },
    { id: "parsed", label: "Parsed", state: "complete" },
    { id: "normalized", label: "Normalized", state: "complete" },
    { id: "validated", label: "Validated", state: "complete" },
    { id: "review", label: "Review", state: "complete" },
    { id: "action", label: "Action", state: "active" },
  ],
  extracted_notice: {
    ...sampleRun.extracted_notice,
    lots: sampleRun.extracted_notice.lots.map((lot) => ({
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

const uploadedRunSummary = {
  ...runSummary,
  id: uploadedRun.id,
  created_at: uploadedRun.created_at,
};

const correctedRunSummary = {
  ...runSummary,
  current_step: correctedRun.current_step,
  audit_event_count: correctedRun.audit_events.length,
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
        if (url.endsWith("/api/runs") && init?.method === "POST") {
          runSummaries = [createdRunSummary, runSummary];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(createdRun),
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
    expect(await screen.findByText("143002-2026")).toBeInTheDocument();
    expect(await screen.findByText("Swissgrid AG - Engineering & Construction")).toBeInTheDocument();
    expect(await screen.findByText("Postgres")).toBeInTheDocument();
    expect(await screen.findAllByText("3 lots")).toHaveLength(2);
    expect(await screen.findByText("5 events")).toBeInTheDocument();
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

    expect(await screen.findByText("Audit trail")).toBeInTheDocument();
    expect(screen.getByText("schema.validated")).toBeInTheDocument();
    expect(screen.getByText("review.pending")).toBeInTheDocument();
    expect(screen.getAllByText("5 events").length).toBeGreaterThanOrEqual(1);
  });

  it("creates a new fixture-backed demo run and refreshes history", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New demo run" }));

    expect(await screen.findByText("Postgres")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Runs" }));

    expect(await screen.findByText("22222222 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getByText("11111111 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getAllByText("143002-2026")).toHaveLength(2);
  });

  it("uploads a PDF and refreshes history", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();

    const uploadInput = screen.getByLabelText("Upload procurement PDF");
    const file = new File(["%PDF-1.7 uploaded"], "143002-2026.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(uploadInput, { target: { files: [file] } });

    expect(await screen.findByText("Postgres")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Runs" }));

    expect(await screen.findByText("33333333 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getByText("11111111 - Demo Operator - review")).toBeInTheDocument();
    expect(screen.getAllByText("143002-2026")).toHaveLength(2);
  });

  it("applies a human deadline correction and shows the audit event", async () => {
    render(<App />);

    expect(await screen.findByText("API online")).toBeInTheDocument();
    expect(await screen.findByText("needs review")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Apply deadline correction" }));

    expect(await screen.findByText("Correction applied")).toBeInTheDocument();
    expect(await screen.findByText("23:00:00 Europe/Zurich confirmed")).toBeInTheDocument();
    expect(await screen.findByText("Current step: action")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Audit" }));

    expect(await screen.findByText("human_review.correction_applied")).toBeInTheDocument();
    expect(screen.getAllByText("6 events").length).toBeGreaterThanOrEqual(1);
  });
});
