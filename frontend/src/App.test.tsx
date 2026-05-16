import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";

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
          json: () =>
            Promise.resolve({
              id: "5a4b58df-61f0-4d55-a9dd-2f6cc2792167",
              domain: "procurement",
              status: "pending",
              created_at: new Date().toISOString(),
              current_step: "ready",
              document_title: "TED Swiss notice sample",
              operator_name: "Demo Operator",
            }),
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the operator console shell", async () => {
    render(<App />);

    expect(screen.getByText("Agentic Workbench")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Procurement/i })).toBeInTheDocument();
    expect(await screen.findByText("API online")).toBeInTheDocument();
    expect(await screen.findByText("TED Swiss notice sample")).toBeInTheDocument();
  });
});

