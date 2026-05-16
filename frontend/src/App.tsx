import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Gauge,
  GitBranch,
  ListChecks,
  Lock,
  PanelLeft,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

type Health = {
  status: string;
  app_name: string;
  environment: string;
  model_provider: string;
};

type DemoRun = {
  id: string;
  domain: "procurement" | "legal";
  status: string;
  created_at: string;
  current_step: string;
  document_title: string;
  operator_name: string;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

const navItems = [
  { label: "Workbench", icon: PanelLeft, active: true },
  { label: "Runs", icon: Activity, active: false },
  { label: "Evals", icon: Gauge, active: false },
  { label: "Audit", icon: ClipboardCheck, active: false },
];

const workflowSteps = [
  { label: "Ingest", state: "complete" },
  { label: "Parse", state: "active" },
  { label: "Validate", state: "pending" },
  { label: "Review", state: "pending" },
  { label: "Action", state: "pending" },
  { label: "Audit", state: "pending" },
];

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [run, setRun] = useState<DemoRun | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadShellData() {
      try {
        const [healthResponse, runResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/health`),
          fetch(`${apiBaseUrl}/api/runs/sample`),
        ]);
        if (!healthResponse.ok || !runResponse.ok) {
          throw new Error("API returned a non-OK response.");
        }
        const [healthPayload, runPayload] = await Promise.all([
          healthResponse.json() as Promise<Health>,
          runResponse.json() as Promise<DemoRun>,
        ]);
        if (!cancelled) {
          setHealth(healthPayload);
          setRun(runPayload);
          setApiError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setApiError(error instanceof Error ? error.message : "API unavailable");
        }
      }
    }

    void loadShellData();

    return () => {
      cancelled = true;
    };
  }, []);

  const healthLabel = useMemo(() => {
    if (apiError) return "API offline";
    if (!health) return "Checking API";
    return "API online";
  }, [apiError, health]);

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="grid min-h-screen grid-cols-1 xl:grid-cols-[248px_1fr]">
        <aside className="border-b border-line bg-panel px-4 py-5 xl:border-b-0 xl:border-r">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-ink text-white">
              <GitBranch size={18} />
            </div>
            <div>
              <h1 className="text-sm font-semibold">Agentic Workbench</h1>
              <p className="text-xs text-muted">Phase 0 skeleton</p>
            </div>
          </div>
          <nav className="space-y-1" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.label}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition ${
                  item.active
                    ? "bg-[#eef4ff] font-medium text-accent"
                    : "text-muted hover:bg-[#f6f8fb] hover:text-ink"
                }`}
                type="button"
              >
                <item.icon size={17} />
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-8 rounded-md border border-line bg-[#fbfcfe] p-3">
            <p className="text-xs font-medium text-ink">Provider</p>
            <p className="mt-1 text-xs text-muted">
              {health?.model_provider ?? "fake"} for no-key demos
            </p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col">
          <header className="flex min-h-16 flex-col gap-3 border-b border-line bg-panel px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Procurement Workbench
              </p>
              <h2 className="text-lg font-semibold">Document-to-action run shell</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex rounded-md border border-line bg-[#f7f9fc] p-1">
                <button className="rounded bg-panel px-3 py-1.5 text-sm font-medium shadow-panel" type="button">
                  Procurement
                </button>
                <button className="px-3 py-1.5 text-sm text-muted" disabled type="button">
                  Legal
                </button>
              </div>
              <StatusPill error={Boolean(apiError)} label={healthLabel} />
            </div>
          </header>

          <div className="grid flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[300px_1fr] 2xl:grid-cols-[300px_1fr_340px]">
            <Panel title="Document" icon={FileText}>
              <div className="rounded-md border border-dashed border-line bg-[#f8fafc] p-4">
                <p className="text-sm font-medium">
                  {run?.document_title ?? "Loading sample run"}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Tier-A TED notice placeholder. Real parsing and extraction begin in the next slice.
                </p>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <Meta label="Domain" value={run?.domain ?? "procurement"} />
                <Meta label="Status" value={run?.status ?? "checking"} />
                <Meta label="Operator" value={run?.operator_name ?? "Demo Operator"} />
              </dl>
            </Panel>

            <Panel title="Workflow Graph" icon={GitBranch}>
              <div className="grid grid-cols-6 gap-2">
                {workflowSteps.map((step) => (
                  <WorkflowNode key={step.label} label={step.label} state={step.state} />
                ))}
              </div>
              <div className="mt-5 rounded-md border border-line bg-[#fbfcfe] p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                  <Play size={16} />
                  Current step: {run?.current_step ?? "ready"}
                </div>
                <p className="text-sm leading-6 text-muted">
                  Phase 0 stops at the shell: no extraction, no LangGraph execution, no Gemini calls.
                  The next slice wires a deterministic Tier-A run against the TED sample set.
                </p>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <Metric label="Schema" value="pending" />
                <Metric label="Trace" value="not wired" />
                <Metric label="Eval" value="not run" />
              </div>
            </Panel>

            <div className="lg:col-span-2 2xl:col-span-1">
              <Panel title="Review & Action" icon={ShieldCheck}>
              <div className="space-y-3">
                <ReviewItem
                  icon={CheckCircle2}
                  label="API shell"
                  tone="success"
                  value={health?.status === "ok" ? "ready" : "checking"}
                />
                <ReviewItem
                  icon={Database}
                  label="Persistence"
                  tone="neutral"
                  value="Docker service only"
                />
                <ReviewItem
                  icon={Lock}
                  label="Authorization"
                  tone="neutral"
                  value="static demo metadata"
                />
                <ReviewItem
                  icon={AlertTriangle}
                  label="Extraction"
                  tone="warning"
                  value="out of scope"
                />
              </div>
              <button className="mt-5 w-full rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-white" type="button">
                Approve action disabled
              </button>
              </Panel>
            </div>
          </div>

          <footer className="border-t border-line bg-panel px-6 py-3">
            <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
              <BottomTab label="Extracted JSON" value="empty" />
              <BottomTab label="Evidence" value="not wired" />
              <BottomTab label="API Payload" value="disabled" />
              <BottomTab label="Audit Events" value="static operator" />
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}

function StatusPill({ error, label }: { error: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${
        error
          ? "border-[#ffd7bd] bg-[#fff8f2] text-warning"
          : "border-[#caead4] bg-[#f3fbf5] text-success"
      }`}
    >
      <span className={`size-2 rounded-full ${error ? "bg-warning" : "bg-success"}`} />
      {label}
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof FileText;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md border border-line bg-panel p-4 shadow-panel">
      <div className="mb-4 flex items-center gap-2">
        <Icon size={17} className="text-muted" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="rounded bg-[#f6f8fb] px-2 py-1 font-medium">{value}</dd>
    </div>
  );
}

function WorkflowNode({ label, state }: { label: string; state: string }) {
  const stateClass =
    state === "complete"
      ? "border-[#caead4] bg-[#f3fbf5] text-success"
      : state === "active"
        ? "border-[#bdd1ff] bg-[#eef4ff] text-accent"
        : "border-line bg-[#f8fafc] text-muted";

  return (
    <div className={`rounded-md border px-3 py-3 text-center text-xs font-medium ${stateClass}`}>
      <ListChecks className="mx-auto mb-2" size={15} />
      {label}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-[#fbfcfe] p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

function ReviewItem({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof CheckCircle2;
  label: string;
  value: string;
  tone: "success" | "warning" | "neutral";
}) {
  const color = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-muted";

  return (
    <div className="flex items-center justify-between rounded-md border border-line bg-[#fbfcfe] p-3 text-sm">
      <div className="flex items-center gap-2">
        <Icon className={color} size={16} />
        <span className="font-medium">{label}</span>
      </div>
      <span className="text-muted">{value}</span>
    </div>
  );
}

function BottomTab({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-line bg-[#fbfcfe] px-3 py-2">
      <span className="font-medium">{label}</span>
      <span className="text-muted">{value}</span>
    </div>
  );
}
