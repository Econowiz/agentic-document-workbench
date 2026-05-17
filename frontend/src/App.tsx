import {
  Activity,
  Braces,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Gauge,
  GitBranch,
  Layers3,
  ListChecks,
  Lock,
  PanelLeft,
  Play,
  Plus,
  SearchCheck,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

type Health = {
  status: string;
  app_name: string;
  environment: string;
  model_provider: string;
};

type WorkflowState = "complete" | "active" | "pending" | "blocked";

type WorkflowStep = {
  id: string;
  label: string;
  state: WorkflowState;
};

type Lot = {
  id: string;
  title: Record<string, string>;
  main_cpv: string;
  submission_deadline_date: string;
  submission_deadline_time: string;
  document_access_restricted: boolean;
  document_access_url: string;
};

type EvidenceSnippet = {
  id: string;
  label: string;
  page: number | null;
  text: string;
};

type AuditEvent = {
  id: string;
  occurred_at: string;
  actor: string;
  event_type: string;
  message: string;
};

type DemoRun = {
  id: string;
  domain: "procurement" | "legal";
  status: string;
  created_at: string;
  current_step: string;
  document_title: string;
  operator_name: string;
  document: {
    publication_number: string;
    title: string;
    source_path: string;
    source_available: boolean;
    parser: string;
    page_count: number | null;
    lot_count: number;
  };
  workflow_steps: WorkflowStep[];
  extracted_notice: {
    buyer: { name: string; city: string; is_utility: boolean };
    project: {
      title: Record<string, string>;
      contract_nature: string;
      procedure_type: string;
      main_cpv: string;
    };
    lots: Lot[];
    validation: {
      schema_name: string;
      schema_valid: boolean;
      provider: string;
      parser: string;
      source_available: boolean;
      pdf_page_count: number | null;
    };
  };
  evidence: EvidenceSnippet[];
  audit_events: AuditEvent[];
  action_payload: ActionPayload | null;
};

type ActionPayload = {
  status: "prepared" | "approved" | "executed";
  idempotency_key: string;
  adapter: string;
  publication_number: string;
  lots: { id: string; title: string; main_cpv: string }[];
  security_scan: { status: "passed" | "blocked"; findings: string[] };
  approval: { approved_by: string; approved_at: string } | null;
  execution: { status: string; external_id: string; idempotent_replay: boolean } | null;
};

type RunSummary = {
  id: string;
  domain: "procurement" | "legal";
  status: string;
  created_at: string;
  current_step: string;
  document_title: string;
  operator_name: string;
  publication_number: string;
  lot_count: number;
  audit_event_count: number;
};

type ViewId = "workbench" | "runs" | "evals" | "audit";

type EvalRun = {
  id: string;
  created_at: string;
  status: "passed" | "failed";
  metrics: { name: string; value: number; threshold: number; passed: boolean }[];
  samples: {
    publication_number: string;
    language: string;
    notice_type: string;
    lot_count_expected: number;
    lot_count_actual: number;
    required_field_completeness: number;
    deadline_match: boolean;
    notice_type_match: boolean;
    evidence_count: number;
    passed: boolean;
  }[];
};

type EvalPrediction = {
  publication_number: string;
  language: string;
  notice_type: string;
  lot_count: number;
  deadline_date: string | null;
  main_cpv: string;
  evidence_count: number;
};

type EvalComparisonRun = {
  id: string;
  created_at: string;
  baseline_provider: string;
  candidate_provider: string;
  status: "passed" | "failed";
  metrics: { name: string; value: number; threshold: number; passed: boolean }[];
  samples: {
    publication_number: string;
    notice_type: string;
    baseline: EvalPrediction;
    candidate: EvalPrediction;
    field_matches: Record<string, boolean>;
    required_field_completeness: number;
    passed: boolean;
  }[];
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";
const defaultEvalCandidateProvider = "fake";

const navConfig: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: "workbench", label: "Workbench", icon: PanelLeft },
  { id: "runs", label: "Runs", icon: Activity },
  { id: "evals", label: "Evals", icon: Gauge },
  { id: "audit", label: "Audit", icon: ClipboardCheck },
];

const fallbackWorkflowSteps: WorkflowStep[] = [
  { id: "uploaded", label: "Uploaded", state: "pending" },
  { id: "parsed", label: "Parsed", state: "pending" },
  { id: "normalized", label: "Normalized", state: "pending" },
  { id: "validated", label: "Validated", state: "pending" },
  { id: "review", label: "Review", state: "pending" },
  { id: "security_scan", label: "Security Scan", state: "pending" },
  { id: "action", label: "Action", state: "pending" },
];

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [run, setRun] = useState<DemoRun | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [evalRun, setEvalRun] = useState<EvalRun | null>(null);
  const [evalComparison, setEvalComparison] = useState<EvalComparisonRun | null>(null);
  const [activeView, setActiveView] = useState<ViewId>("workbench");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [creatingRun, setCreatingRun] = useState(false);
  const [uploadingRun, setUploadingRun] = useState(false);
  const [correctingReview, setCorrectingReview] = useState(false);
  const [actionBusy, setActionBusy] = useState<"prepare" | "approve" | "execute" | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  async function fetchRunSummaries() {
    const runsResponse = await fetch(`${apiBaseUrl}/api/runs`);
    if (!runsResponse.ok) {
      throw new Error("Run history returned a non-OK response.");
    }
    return (await runsResponse.json()) as RunSummary[];
  }

  async function fetchEvalRun() {
    const response = await fetch(`${apiBaseUrl}/api/evals/latest`);
    if (!response.ok) {
      throw new Error("Eval endpoint returned a non-OK response.");
    }
    return (await response.json()) as EvalRun;
  }

  async function fetchEvalComparison() {
    const response = await fetch(
      `${apiBaseUrl}/api/evals/model-comparison?provider=${defaultEvalCandidateProvider}`,
    );
    if (!response.ok) {
      throw new Error("Eval comparison endpoint returned a non-OK response.");
    }
    return (await response.json()) as EvalComparisonRun;
  }

  useEffect(() => {
    let cancelled = false;

    async function loadShellData() {
      try {
        const [healthResponse, runResponse, evalPayload, comparisonPayload] = await Promise.all([
          fetch(`${apiBaseUrl}/health`),
          fetch(`${apiBaseUrl}/api/runs/sample`),
          fetchEvalRun(),
          fetchEvalComparison(),
        ]);
        if (!healthResponse.ok || !runResponse.ok) {
          throw new Error("API returned a non-OK response.");
        }
        const [healthPayload, runPayload] = await Promise.all([
          healthResponse.json() as Promise<Health>,
          runResponse.json() as Promise<DemoRun>,
        ]);
        const runsPayload = await fetchRunSummaries();
        if (!cancelled) {
          setHealth(healthPayload);
          setRun(runPayload);
          setEvalRun(evalPayload);
          setEvalComparison(comparisonPayload);
          setRuns(runsPayload);
          setSelectedRunId(runPayload.id);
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

  async function loadRunDetail(runId: string) {
    try {
      const response = await fetch(`${apiBaseUrl}/api/runs/${runId}`);
      if (!response.ok) {
        throw new Error("Run detail returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      setRun(payload);
      setSelectedRunId(payload.id);
      setActiveView("workbench");
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    }
  }

  async function createRun() {
    setCreatingRun(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/runs`, { method: "POST" });
      if (!response.ok) {
        throw new Error("Run creation returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      const runsPayload = await fetchRunSummaries();
      setRun(payload);
      setRuns(runsPayload);
      setSelectedRunId(payload.id);
      setActiveView("workbench");
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setCreatingRun(false);
    }
  }

  async function uploadPdf(file: File) {
    setUploadingRun(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`${apiBaseUrl}/api/runs/upload`, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        throw new Error("PDF upload returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      const runsPayload = await fetchRunSummaries();
      setRun(payload);
      setRuns(runsPayload);
      setSelectedRunId(payload.id);
      setActiveView("workbench");
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setUploadingRun(false);
    }
  }

  async function applyDeadlineCorrection() {
    if (!run) return;

    setCorrectingReview(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/runs/${run.id}/review/correction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: "submission_deadline_time",
          corrected_value: "23:00:00 Europe/Zurich confirmed",
          note: "Reviewer resolved conflicting timezone wording in the source notice.",
        }),
      });
      if (!response.ok) {
        throw new Error("Review correction returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      const runsPayload = await fetchRunSummaries();
      setRun(payload);
      setRuns(runsPayload);
      setSelectedRunId(payload.id);
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setCorrectingReview(false);
    }
  }

  async function runActionStep(step: "prepare" | "approve" | "execute") {
    if (!run) return;

    setActionBusy(step);
    try {
      const response = await fetch(`${apiBaseUrl}/api/runs/${run.id}/action/${step}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: `Operator requested ${step}.` }),
      });
      if (!response.ok) {
        throw new Error(`Action ${step} returned a non-OK response.`);
      }
      const payload = (await response.json()) as DemoRun;
      const [runsPayload, evalPayload, comparisonPayload] = await Promise.all([
        fetchRunSummaries(),
        fetchEvalRun(),
        fetchEvalComparison(),
      ]);
      setRun(payload);
      setRuns(runsPayload);
      setEvalRun(evalPayload);
      setEvalComparison(comparisonPayload);
      setSelectedRunId(payload.id);
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setActionBusy(null);
    }
  }

  const healthLabel = useMemo(() => {
    if (apiError) return "API offline";
    if (!health) return "Checking API";
    return "API online";
  }, [apiError, health]);

  const workflowSteps = run?.workflow_steps ?? fallbackWorkflowSteps;
  const lots = run?.extracted_notice?.lots ?? [];
  const validation = run?.extracted_notice?.validation;
  const firstEvidence = run?.evidence?.[0];
  const navItems = navConfig.map((item) => ({ ...item, active: item.id === activeView }));
  const deadlineTime = lots[0]?.submission_deadline_time ?? "not loaded";
  const correctionApplied = Boolean(
    run?.audit_events.some((event) => event.event_type === "human_review.correction_applied"),
  );
  const actionStatus = run?.action_payload?.status ?? "not prepared";
  const canPrepareAction = Boolean(run && run.status === "ready_for_action" && !run.action_payload);
  const canApproveAction = Boolean(
    run && run.status === "action_prepared" && run.action_payload?.status === "prepared",
  );
  const canExecuteAction = Boolean(
    run && run.status === "action_approved" && run.action_payload?.status === "approved",
  );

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
              <p className="text-xs text-muted">Vertical 1</p>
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
                onClick={() => setActiveView(item.id)}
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
              {validation?.provider ?? health?.model_provider ?? "fake"} deterministic
            </p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col">
          <header className="flex min-h-16 flex-col gap-3 border-b border-line bg-panel px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Procurement Workbench
              </p>
              <h2 className="text-lg font-semibold">TED multi-lot review run</h2>
            </div>
            <div className="flex items-center gap-3">
              <input
                ref={uploadInputRef}
                accept="application/pdf"
                aria-label="Upload procurement PDF"
                className="hidden"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void uploadPdf(file);
                }}
                type="file"
              />
              <button
                className="flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:text-muted"
                disabled={uploadingRun}
                onClick={() => uploadInputRef.current?.click()}
                type="button"
              >
                <Upload size={16} />
                {uploadingRun ? "Uploading" : "Upload PDF"}
              </button>
              <button
                className="flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-muted"
                disabled={creatingRun}
                onClick={() => void createRun()}
                type="button"
              >
                <Plus size={16} />
                {creatingRun ? "Creating" : "New demo run"}
              </button>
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

          {activeView === "workbench" ? (
            <div className="grid flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[320px_1fr] 2xl:grid-cols-[320px_1fr_360px]">
              <Panel title="Document" icon={FileText}>
                <div className="rounded-md border border-line bg-[#f8fafc] p-4">
                  <p className="text-sm font-semibold">
                    {run?.document_title ?? "Loading sample run"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    {run?.extracted_notice?.buyer.name ?? "Swissgrid AG - Engineering & Construction"}
                  </p>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <Meta label="Publication" value={run?.document?.publication_number ?? "143002-2026"} />
                  <Meta label="Parser" value={run?.document?.parser ?? "pymupdf+cleanup"} />
                  <Meta label="Pages" value={formatNullable(run?.document?.page_count)} />
                  <Meta label="Source" value={run?.document?.source_available ? "local PDF" : "fixture"} />
                  <Meta label="Lots" value={`${run?.document?.lot_count ?? (lots.length || 3)}`} />
                </dl>
              </Panel>

              <Panel title="Workflow Graph" icon={GitBranch}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  {workflowSteps.map((step) => (
                    <WorkflowNode key={step.id} label={step.label} state={step.state} />
                  ))}
                </div>
                <div className="mt-5 rounded-md border border-line bg-[#fbfcfe] p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                    <Play size={16} />
                    Current step: {run?.current_step ?? "loading"}
                  </div>
                  <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                    <Metric label="Schema" value={validation?.schema_valid ? "valid" : "pending"} />
                    <Metric label="Notice type" value={run?.extracted_notice?.project.procedure_type ?? "open"} />
                    <Metric label="Main CPV" value={run?.extracted_notice?.project.main_cpv ?? "45232210"} />
                  </div>
                </div>
                {firstEvidence ? (
                  <div className="mt-5 rounded-md border border-line bg-[#fbfcfe] p-4 text-sm">
                    <div className="mb-2 flex items-center gap-2 font-medium">
                      <SearchCheck size={16} />
                      {firstEvidence.label}
                    </div>
                    <p className="leading-6 text-muted">{firstEvidence.text}</p>
                  </div>
                ) : null}
              </Panel>

              <div className="lg:col-span-2 2xl:col-span-1">
                <Panel title="Review & Action" icon={ShieldCheck}>
                  <div className="space-y-3">
                    <ReviewItem
                      icon={CheckCircle2}
                      label="Schema"
                      tone={validation?.schema_valid ? "success" : "neutral"}
                      value={validation?.schema_valid ? "valid" : "pending"}
                    />
                    <ReviewItem
                      icon={Braces}
                      label="Provider"
                      tone="success"
                      value={validation?.provider ?? "fake"}
                    />
                    <ReviewItem
                      icon={Layers3}
                      label="Extraction"
                      tone="success"
                      value={`${lots.length || 3} lots`}
                    />
                    <ReviewItem
                      icon={Database}
                      label="Persistence"
                      tone="neutral"
                      value="Postgres"
                    />
                    <ReviewItem
                      icon={Lock}
                      label="Action"
                      tone={run?.action_payload ? "success" : "warning"}
                      value={actionStatus}
                    />
                  </div>
                  <div className="mt-4 rounded-md border border-[#ffd7bd] bg-[#fff8f2] p-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">Deadline review</p>
                        <p className="mt-1 text-xs text-muted">{deadlineTime}</p>
                      </div>
                      <span className="rounded bg-panel px-2 py-1 text-xs font-medium text-warning">
                        {correctionApplied ? "corrected" : "needs review"}
                      </span>
                    </div>
                    <button
                      className="mt-3 w-full rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:text-muted"
                      disabled={!run || correctionApplied || correctingReview}
                      onClick={() => void applyDeadlineCorrection()}
                      type="button"
                    >
                      {correctionApplied
                        ? "Correction applied"
                        : correctingReview
                          ? "Applying correction"
                          : "Apply deadline correction"}
                    </button>
                  </div>
                  <div className="mt-4 rounded-md border border-line bg-[#fbfcfe] p-3 text-sm">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">Mock ERP action</p>
                        <p className="mt-1 text-xs text-muted">
                          {run?.action_payload?.idempotency_key
                            ? `Key ${run.action_payload.idempotency_key.slice(0, 12)}...`
                            : "Prepare after review correction"}
                        </p>
                      </div>
                      <span className="rounded bg-[#eef4ff] px-2 py-1 text-xs font-medium text-accent">
                        {run?.action_payload?.adapter ?? "mock_erp"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      <ActionButton
                        disabled={!canPrepareAction || actionBusy !== null}
                        icon={ShieldCheck}
                        label={actionBusy === "prepare" ? "Preparing" : "Prepare"}
                        onClick={() => void runActionStep("prepare")}
                      />
                      <ActionButton
                        disabled={!canApproveAction || actionBusy !== null}
                        icon={CheckCircle2}
                        label={actionBusy === "approve" ? "Approving" : "Approve"}
                        onClick={() => void runActionStep("approve")}
                      />
                      <ActionButton
                        disabled={!canExecuteAction || actionBusy !== null}
                        icon={Send}
                        label={actionBusy === "execute" ? "Executing" : "Execute"}
                        onClick={() => void runActionStep("execute")}
                      />
                    </div>
                  </div>
                </Panel>
              </div>
            </div>
          ) : activeView === "runs" ? (
            <RunsView
              runs={runs}
              selectedRunId={selectedRunId}
              onSelect={(runId) => void loadRunDetail(runId)}
            />
          ) : activeView === "audit" ? (
            <AuditView run={run} />
          ) : (
            <EvalsView evalRun={evalRun} evalComparison={evalComparison} />
          )}

          <footer className="border-t border-line bg-panel px-6 py-3">
            <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
              <BottomTab label="Extracted JSON" value={`${lots.length || 3} lots`} />
              <BottomTab label="Evidence" value={`${run?.evidence?.length ?? 0} snippets`} />
              <BottomTab label="API Payload" value={run?.action_payload?.status ?? "disabled"} />
              <BottomTab label="Audit Events" value={`${run?.audit_events?.length ?? 0} events`} />
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}

function RunsView({
  runs,
  selectedRunId,
  onSelect,
}: {
  runs: RunSummary[];
  selectedRunId: string | null;
  onSelect: (runId: string) => void;
}) {
  return (
    <div className="flex-1 p-4">
      <Panel title="Persisted runs" icon={Activity}>
        <div className="overflow-hidden rounded-md border border-line">
          <div className="grid grid-cols-[1fr_120px_100px] gap-3 bg-[#f8fafc] px-4 py-3 text-xs font-medium uppercase tracking-wide text-muted md:grid-cols-[1fr_140px_100px_110px_110px]">
            <span>Run</span>
            <span>Publication</span>
            <span>Status</span>
            <span className="hidden md:block">Lots</span>
            <span className="hidden md:block">Audit</span>
          </div>
          {runs.length > 0 ? (
            <div className="divide-y divide-line">
              {runs.map((item) => (
                <button
                  key={item.id}
                  className={`grid w-full grid-cols-[1fr_120px_100px] gap-3 px-4 py-4 text-left text-sm transition hover:bg-[#f6f8fb] md:grid-cols-[1fr_140px_100px_110px_110px] ${
                    item.id === selectedRunId ? "bg-[#eef4ff]" : "bg-panel"
                  }`}
                  onClick={() => onSelect(item.id)}
                  type="button"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.document_title}</span>
                    <span className="mt-1 block text-xs text-muted">
                      {shortRunId(item.id)} - {item.operator_name} - {item.current_step}
                    </span>
                  </span>
                  <span className="font-medium">{item.publication_number}</span>
                  <span className="text-muted">{item.status.replaceAll("_", " ")}</span>
                  <span className="hidden text-muted md:block">{item.lot_count} lots</span>
                  <span className="hidden text-muted md:block">{item.audit_event_count} events</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8 text-sm text-muted">No persisted runs loaded.</div>
          )}
        </div>
      </Panel>
    </div>
  );
}

function AuditView({ run }: { run: DemoRun | null }) {
  const events = run?.audit_events ?? [];

  return (
    <div className="flex-1 p-4">
      <Panel title="Audit trail" icon={ClipboardCheck}>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
          <Metric label="Run" value={run?.document.publication_number ?? "not loaded"} />
          <Metric label="Status" value={run?.status.replaceAll("_", " ") ?? "pending"} />
          <Metric label="Events" value={`${events.length} events`} />
        </div>
        <div className="space-y-3">
          {events.map((event, index) => (
            <div key={event.id} className="rounded-md border border-line bg-[#fbfcfe] p-4">
              <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-[#eef4ff] text-xs font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span className="font-semibold">{event.event_type}</span>
                </div>
                <span className="text-xs text-muted">{event.actor}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">{event.message}</p>
            </div>
          ))}
          {events.length === 0 ? (
            <div className="rounded-md border border-line bg-[#fbfcfe] p-6 text-sm text-muted">
              No audit events loaded.
            </div>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

function EvalsView({
  evalRun,
  evalComparison,
}: {
  evalRun: EvalRun | null;
  evalComparison: EvalComparisonRun | null;
}) {
  const metrics = evalRun?.metrics ?? [];
  const samples = evalRun?.samples ?? [];
  const comparisonMetrics = evalComparison?.metrics ?? [];
  const comparisonSamples = evalComparison?.samples ?? [];

  return (
    <div className="flex-1 p-4">
      <Panel title="Evals" icon={Gauge}>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
          <Metric label="Status" value={evalRun?.status ?? "loading"} />
          <Metric label="Samples" value={`${samples.length} TED notices`} />
          <Metric label="Gate" value={evalRun?.status === "passed" ? "passing" : "pending"} />
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm lg:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.name} className="rounded-md border border-line bg-[#fbfcfe] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-medium">{metric.name.replaceAll("_", " ")}</span>
                <span className={metric.passed ? "text-success" : "text-warning"}>
                  {metric.passed ? "pass" : "fail"}
                </span>
              </div>
              <p className="text-sm text-muted">
                {metric.value} / threshold {metric.threshold}
              </p>
            </div>
          ))}
        </div>
        <div className="mb-4 rounded-md border border-line bg-[#fbfcfe] p-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Provider comparison</p>
              <p className="mt-1 text-xs text-muted">
                {evalComparison
                  ? `${evalComparison.candidate_provider} candidate vs ${evalComparison.baseline_provider} baseline`
                  : "loading"}
              </p>
            </div>
            <span
              className={`w-fit rounded px-2 py-1 text-xs font-medium ${
                evalComparison?.status === "passed"
                  ? "bg-[#f3fbf5] text-success"
                  : "bg-[#fff8f2] text-warning"
              }`}
            >
              {evalComparison?.status ?? "pending"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
            {comparisonMetrics.map((metric) => (
              <Metric
                key={metric.name}
                label={metric.name.replaceAll("_", " ")}
                value={`${metric.value}/${metric.threshold}`}
              />
            ))}
            {comparisonMetrics.length === 0 ? (
              <Metric label="Comparison" value="loading" />
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {comparisonSamples.map((sample) => (
              <span
                key={sample.publication_number}
                className={`rounded px-2 py-1 font-medium ${
                  sample.passed ? "bg-[#eef4ff] text-accent" : "bg-[#fff8f2] text-warning"
                }`}
              >
                {sample.publication_number}: {sample.passed ? "match" : "review"}
              </span>
            ))}
          </div>
        </div>
        <div className="overflow-hidden rounded-md border border-line">
          <div className="grid grid-cols-[120px_80px_90px_1fr] gap-3 bg-[#f8fafc] px-4 py-3 text-xs font-medium uppercase tracking-wide text-muted md:grid-cols-[140px_80px_90px_120px_120px_1fr]">
            <span>Publication</span>
            <span>Lang</span>
            <span>Type</span>
            <span className="hidden md:block">Lots</span>
            <span className="hidden md:block">Evidence</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-line">
            {samples.map((sample) => (
              <div
                key={sample.publication_number}
                className="grid grid-cols-[120px_80px_90px_1fr] gap-3 bg-panel px-4 py-4 text-sm md:grid-cols-[140px_80px_90px_120px_120px_1fr]"
              >
                <span className="font-medium">{sample.publication_number}</span>
                <span className="text-muted">{sample.language}</span>
                <span className="text-muted">{sample.notice_type}</span>
                <span className="hidden text-muted md:block">
                  {sample.lot_count_actual}/{sample.lot_count_expected}
                </span>
                <span className="hidden text-muted md:block">{sample.evidence_count} snippets</span>
                <span className={sample.passed ? "text-success" : "text-warning"}>
                  {sample.passed ? "passed" : "needs attention"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}

function formatNullable(value: number | null | undefined) {
  return value == null ? "not loaded" : `${value}`;
}

function shortRunId(runId: string) {
  return runId.slice(0, 8);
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
  icon: LucideIcon;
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
      <dd className="rounded bg-[#f6f8fb] px-2 py-1 text-right font-medium">{value}</dd>
    </div>
  );
}

function WorkflowNode({ label, state }: { label: string; state: WorkflowState }) {
  const stateClass =
    state === "complete"
      ? "border-[#caead4] bg-[#f3fbf5] text-success"
      : state === "active"
        ? "border-[#bdd1ff] bg-[#eef4ff] text-accent"
        : state === "blocked"
          ? "border-[#ffd7bd] bg-[#fff8f2] text-warning"
          : "border-line bg-[#f8fafc] text-muted";

  return (
    <div className={`min-h-20 rounded-md border px-3 py-3 text-center text-xs font-medium ${stateClass}`}>
      <ListChecks className="mx-auto mb-2" size={15} />
      {label}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-panel p-3">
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
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "success" | "warning" | "neutral";
}) {
  const color = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-muted";

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-[#fbfcfe] p-3 text-sm">
      <div className="flex items-center gap-2">
        <Icon className={color} size={16} />
        <span className="font-medium">{label}</span>
      </div>
      <span className="text-right text-muted">{value}</span>
    </div>
  );
}

function ActionButton({
  disabled,
  icon: Icon,
  label,
  onClick,
}: {
  disabled: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="flex items-center justify-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-[#d7dde6] disabled:text-muted"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Icon size={16} />
      {label}
    </button>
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
