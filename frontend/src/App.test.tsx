import { render, screen } from "@testing-library/react";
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

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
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
});
