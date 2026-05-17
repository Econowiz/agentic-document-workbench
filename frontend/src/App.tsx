import {
  IconActivity,
  IconBraces,
  IconCircleCheck,
  IconClipboardCheck,
  IconDatabase,
  IconFileText,
  IconGauge,
  IconGitBranch,
  IconLayersIntersect,
  IconLayoutSidebar,
  IconListCheck,
  IconLock,
  IconPlayerPlay,
  IconPlus,
  IconSearch,
  IconSend,
  IconShieldCheck,
  IconUpload,
} from "@tabler/icons-react";
import type { TablerIcon } from "@tabler/icons-react";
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

type ValidationMetadata = {
  schema_name: string;
  schema_valid: boolean;
  provider: string;
  parser: string;
  source_available: boolean;
  pdf_page_count: number | null;
};

type EvidenceSnippet = {
  id: string;
  label: string;
  page: number | null;
  text: string;
};

type ProcurementNotice = {
  buyer: { name: string; city: string; is_utility: boolean };
  project: {
    title: Record<string, string>;
    contract_nature: string;
    procedure_type: string;
    main_cpv: string;
  };
  lots: Lot[];
  validation: ValidationMetadata;
};

type LegalDecision = {
  schema_name: string;
  case_id: string;
  court: string;
  chamber: string;
  decision_date: string;
  language: string;
  parties: { role: string; name: string }[];
  legal_basis: string[];
  citations: { id: string; citation: string; kind: string; grounded: boolean; evidence_id: string }[];
  outcome: string;
  case_type: string;
  summary: string;
  related_precedents: {
    case_id: string;
    court: string;
    decision_date: string;
    relevance_score: number;
    reason: string;
    citation: string;
  }[];
  research_packet: {
    packet_id: string;
    title: string;
    key_questions: string[];
    grounded_summary: string;
    citation_check_status: string;
    recommended_next_step: string;
  };
  evidence: EvidenceSnippet[];
  validation: ValidationMetadata;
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
  extracted_notice: ProcurementNotice | LegalDecision;
  evidence: EvidenceSnippet[];
  audit_events: AuditEvent[];
  action_payload: ActionPayload | null;
};

type ProcurementActionPayload = {
  status: "prepared" | "approved" | "executed";
  idempotency_key: string;
  adapter: string;
  publication_number: string;
  lots: { id: string; title: string; main_cpv: string }[];
  security_scan: { status: "passed" | "blocked"; findings: string[] };
  approval: { approved_by: string; approved_at: string } | null;
  execution: { status: string; external_id: string; idempotent_replay: boolean } | null;
};

type LegalActionPayload = {
  schema_name: "legal.research_packet.v1";
  status: "generated";
  adapter: "mock_document_api";
  case_id: string;
  citation_count: number;
  related_precedent_count: number;
  packet: LegalDecision["research_packet"];
};

type ActionPayload = ProcurementActionPayload | LegalActionPayload;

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
type DomainId = "procurement" | "legal";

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
const iconStroke = 1.8;

const navConfig: { id: ViewId; label: string; icon: TablerIcon }[] = [
  { id: "workbench", label: "Workbench", icon: IconLayoutSidebar },
  { id: "runs", label: "Runs", icon: IconActivity },
  { id: "evals", label: "Evals", icon: IconGauge },
  { id: "audit", label: "Audit", icon: IconClipboardCheck },
];

const fallbackWorkflowSteps: WorkflowStep[] = [
  { id: "uploaded", label: "Tender loaded", state: "pending" },
  { id: "parsed", label: "Document read", state: "pending" },
  { id: "normalized", label: "Data cleaned", state: "pending" },
  { id: "validated", label: "Data checked", state: "pending" },
  { id: "review", label: "Reviewer check", state: "pending" },
  { id: "security_scan", label: "Safety check", state: "pending" },
  { id: "action", label: "ERP handoff", state: "pending" },
];

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [run, setRun] = useState<DemoRun | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [evalRun, setEvalRun] = useState<EvalRun | null>(null);
  const [evalComparison, setEvalComparison] = useState<EvalComparisonRun | null>(null);
  const [activeView, setActiveView] = useState<ViewId>("workbench");
  const [activeDomain, setActiveDomain] = useState<DomainId>("procurement");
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
          setActiveDomain(runPayload.domain);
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
      setActiveDomain(payload.domain);
      setActiveView("workbench");
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    }
  }

  async function createRun() {
    setCreatingRun(true);
    try {
      const endpoint = activeDomain === "legal" ? "/api/runs/legal" : "/api/runs";
      const response = await fetch(`${apiBaseUrl}${endpoint}`, { method: "POST" });
      if (!response.ok) {
        throw new Error("Run creation returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      const runsPayload = await fetchRunSummaries();
      setRun(payload);
      setRuns(runsPayload);
      setSelectedRunId(payload.id);
      setActiveDomain(payload.domain);
      setActiveView("workbench");
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setCreatingRun(false);
    }
  }

  async function loadDomainSample(domain: DomainId) {
    setCreatingRun(true);
    try {
      const endpoint = domain === "legal" ? "/api/runs/legal/sample" : "/api/runs/sample";
      const response = await fetch(`${apiBaseUrl}${endpoint}`);
      if (!response.ok) {
        throw new Error("Sample run returned a non-OK response.");
      }
      const payload = (await response.json()) as DemoRun;
      const runsPayload = await fetchRunSummaries();
      setRun(payload);
      setRuns(runsPayload);
      setSelectedRunId(payload.id);
      setActiveDomain(payload.domain);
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
      setActiveDomain(payload.domain);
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
      setActiveDomain(payload.domain);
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
      setActiveDomain(payload.domain);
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

  const isLegal = activeDomain === "legal" || run?.domain === "legal";
  const legalDecision = isLegal && run ? (run.extracted_notice as LegalDecision) : null;
  const procurementNotice = !isLegal && run ? (run.extracted_notice as ProcurementNotice) : null;
  const procurementActionPayload = !isLegal ? (run?.action_payload as ProcurementActionPayload | null | undefined) : null;
  const workflowSteps = run?.workflow_steps ?? fallbackWorkflowSteps;
  const lots = procurementNotice?.lots ?? [];
  const validation = run?.extracted_notice?.validation;
  const firstEvidence = run?.evidence?.[0];
  const navItems = navConfig.map((item) => ({ ...item, active: item.id === activeView }));
  const deadlineTime = lots[0]?.submission_deadline_time ?? "not loaded";
  const correctionApplied = Boolean(
    run?.audit_events.some((event) => event.event_type === "human_review.correction_applied"),
  );
  const actionStatus = formatActionStatus(procurementActionPayload?.status);
  const safetyStatus = formatSafetyStatus(procurementActionPayload?.security_scan.status);
  const savedStatus = run ? "saved" : "pending";
  const canPrepareAction = Boolean(run && run.status === "ready_for_action" && !run.action_payload);
  const canApproveAction = Boolean(
    run && run.status === "action_prepared" && procurementActionPayload?.status === "prepared",
  );
  const canExecuteAction = Boolean(
    run && run.status === "action_approved" && procurementActionPayload?.status === "approved",
  );
  const primaryDocumentId = run?.document?.publication_number ?? (isLegal ? "BGer 4A_123/2025" : "143002-2026");
  const primaryCount = isLegal ? (legalDecision?.citations.length ?? 3) : (run?.document?.lot_count ?? (lots.length || 3));
  const primaryCountLabel = isLegal ? "citations" : "lots";
  const evidenceLabel = isLegal ? "Evidence" : "Evidence";
  const handoffLabel = isLegal ? "Research packet" : "ERP handoff";
  const handoffStatus = isLegal ? (run?.action_payload ? "generated" : "pending") : actionStatus;

  return (
    <main className="min-h-screen bg-canvas px-3 py-4 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1660px] overflow-hidden rounded-[18px] bg-panel shadow-soft xl:grid-cols-[260px_1fr]">
        <aside className="border-b border-line bg-[#fbfbfd]/95 px-4 py-5 xl:border-b-0 xl:border-r">
          <div className="mb-6 flex items-center gap-2">
            <span className="size-3 rounded-full bg-[#ff5f57]" />
            <span className="size-3 rounded-full bg-[#febc2e]" />
            <span className="size-3 rounded-full bg-[#28c840]" />
          </div>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-ink text-white shadow-panel">
              <IconGitBranch size={19} stroke={iconStroke} />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold">Agentic Workbench</h1>
              <p className="text-xs text-muted">{isLegal ? "Legal vertical" : "Procurement vertical"}</p>
            </div>
          </div>
          <nav className="space-y-1" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.label}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  item.active
                    ? "bg-[#f1f2f5] font-semibold text-ink shadow-panel"
                    : "text-[#555969] hover:bg-[#f5f6f8] hover:text-ink"
                }`}
                onClick={() => setActiveView(item.id)}
                type="button"
              >
                <item.icon size={18} stroke={iconStroke} />
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-8 rounded-2xl border border-line bg-panel p-4 shadow-panel">
            <div className="mb-3 flex items-center gap-2">
              <IconShieldCheck size={18} stroke={iconStroke} className="text-success" />
              <p className="text-sm font-semibold text-ink">{isLegal ? "Research checks" : "Tender checks"}</p>
            </div>
            <div className="space-y-2 text-xs">
              <GuardrailStatus label="Data checks" value={validation?.schema_valid ? "passed" : "pending"} tone={validation?.schema_valid ? "success" : "neutral"} />
              <GuardrailStatus label={isLegal ? "Citations" : "Review"} value={isLegal ? "grounded" : correctionApplied ? "complete" : "needed"} tone={isLegal || correctionApplied ? "success" : "warning"} />
              <GuardrailStatus label={isLegal ? "Precedents" : "Safety check"} value={isLegal ? "ranked" : safetyStatus} tone={isLegal || procurementActionPayload?.security_scan.status === "passed" ? "success" : "neutral"} />
              <GuardrailStatus label={handoffLabel} value={handoffStatus} tone={run?.action_payload ? "success" : "neutral"} />
            </div>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col bg-panel">
          <header className="border-b border-line bg-panel px-5 py-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-5">
                <span className="border-b-2 border-ink pb-2 text-sm font-semibold">
                  {isLegal ? "Legal workbench" : "Tender workbench"}
                </span>
                <span className="pb-2 text-sm text-muted">
                  {isLegal ? "Swiss court decision research" : "Swissgrid multi-lot tender"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <span>Operator: {run?.operator_name ?? "Demo Operator"}</span>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {activeView === "workbench" ? (
                <div className="grid flex-1 grid-cols-2 gap-4 md:grid-cols-5">
                  <TopMetric label={isLegal ? "Case" : "Publication"} value={isLegal ? shortCaseId(primaryDocumentId) : `TED ${shortPublication(primaryDocumentId)}`} />
                  <TopMetric label={isLegal ? "Citations" : "Lots"} value={`${primaryCount}`} suffix={primaryCountLabel} />
                  <TopMetric label="Data checks" value={validation?.schema_valid ? "passed" : "pending"} />
                  <TopMetric label="Audit trail" value={`${run?.audit_events?.length ?? 0}`} />
                  <TopMetric label={handoffLabel} value={handoffStatus} />
                </div>
              ) : (
                <div className="flex-1" />
              )}
              <div className="flex flex-wrap items-center gap-3">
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
                  className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-sm font-medium text-ink shadow-panel disabled:cursor-not-allowed disabled:text-muted"
                  disabled={uploadingRun || isLegal}
                  onClick={() => uploadInputRef.current?.click()}
                  type="button"
                >
                  <IconUpload size={16} stroke={iconStroke} />
                  {uploadingRun ? "Uploading" : "Upload PDF"}
                </button>
                <button
                  className="flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white shadow-panel disabled:cursor-not-allowed disabled:bg-muted"
                  disabled={creatingRun}
                  onClick={() => void createRun()}
                  type="button"
                >
                  <IconPlus size={16} stroke={iconStroke} />
                  {creatingRun ? "Creating" : isLegal ? "New legal sample" : "New sample tender"}
                </button>
                <div className="flex rounded-xl border border-line bg-[#f7f8fa] p-1">
                  <button
                    className={`rounded-lg px-3 py-1.5 text-sm ${!isLegal ? "bg-panel font-semibold shadow-panel" : "text-muted"}`}
                    onClick={() => void loadDomainSample("procurement")}
                    type="button"
                  >
                    Procurement
                  </button>
                  <button
                    className={`rounded-lg px-3 py-1.5 text-sm ${isLegal ? "bg-panel font-semibold shadow-panel" : "text-muted"}`}
                    onClick={() => void loadDomainSample("legal")}
                    type="button"
                  >
                    Legal
                  </button>
                </div>
                <StatusPill error={Boolean(apiError)} label={healthLabel} />
              </div>
            </div>
          </header>

          {activeView === "workbench" ? (
            <div className="grid flex-1 grid-cols-1 gap-4 bg-[#fbfbfc] p-4 lg:grid-cols-[300px_1fr] 2xl:grid-cols-[300px_1fr_340px]">
              <Panel title={isLegal ? "Court decision" : "Tender notice"} icon={IconFileText}>
                <div className="rounded-2xl border border-line bg-[#fafbfc] p-4">
                  <p className="text-sm font-semibold leading-5">
                    {run?.document_title ?? "Loading sample run"}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    {isLegal
                      ? legalDecision?.court ?? "Swiss Federal Supreme Court"
                      : procurementNotice?.buyer.name ?? "Swissgrid AG - Engineering & Construction"}
                  </p>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <Meta label={isLegal ? "Case" : "Publication"} value={primaryDocumentId} />
                  <Meta label={isLegal ? "Court" : "Reader"} value={isLegal ? legalDecision?.chamber ?? "I. civil law division" : "PDF text reader"} />
                  <Meta label={isLegal ? "Decision date" : "Pages"} value={isLegal ? legalDecision?.decision_date ?? "2025-11-12" : formatNullable(run?.document?.page_count)} />
                  <Meta label="Source" value={run?.document?.source_available ? "source PDF" : isLegal ? "legal fixture" : "sample data"} />
                  <Meta label={isLegal ? "Citations" : "Lots"} value={`${primaryCount}`} />
                </dl>
              </Panel>

              <Panel title={isLegal ? "Legal workflow" : "Tender workflow"} icon={IconGitBranch} spacious>
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                      {isLegal ? "Current legal run" : "Current tender run"}
                    </p>
                    <h3 className="mt-1 text-xl font-semibold">
                      {isLegal ? "Decision-to-research progress" : "Review and handoff progress"}
                    </h3>
                  </div>
                  <div className="text-sm text-muted">
                    {workflowSteps.filter((step) => step.state === "complete").length}/{workflowSteps.length} complete
                  </div>
                </div>
                <WorkflowTimeline steps={workflowSteps} />
                <div className="mt-5 rounded-2xl border border-line bg-[#fbfcfe] p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <IconPlayerPlay size={16} stroke={iconStroke} />
                    Current stage: {formatWorkflowStage(run?.current_step)}
                  </div>
                  <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                    <Metric label="Data checks" value={validation?.schema_valid ? "passed" : "pending"} />
                    <Metric label={isLegal ? "Case type" : "Tender type"} value={isLegal ? legalDecision?.case_type ?? "public procurement appeal" : formatTenderType(procurementNotice?.project.procedure_type)} />
                    <Metric label={isLegal ? "Outcome" : "Category code"} value={isLegal ? legalDecision?.outcome ?? "not loaded" : procurementNotice?.project.main_cpv ?? "45232210"} />
                  </div>
                </div>
                {firstEvidence ? (
                  <div className="mt-5 rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
                    <div className="mb-2 flex items-center gap-2 font-semibold">
                      <IconSearch size={16} stroke={iconStroke} />
                      {firstEvidence.label}
                    </div>
                    <p className="leading-6 text-muted">{firstEvidence.text}</p>
                  </div>
                ) : null}
              </Panel>

              <div className="lg:col-span-2 2xl:col-span-1">
                <Panel title={isLegal ? "Research packet" : "Review and handoff"} icon={IconShieldCheck}>
                  <div className="space-y-3">
                    <ReviewItem
                      icon={IconCircleCheck}
                      label="Data checks"
                      tone={validation?.schema_valid ? "success" : "neutral"}
                      value={validation?.schema_valid ? "passed" : "pending"}
                    />
                    <ReviewItem icon={IconBraces} label={isLegal ? "Legal metadata" : "Tender data"} tone="success" value="ready" />
                    <ReviewItem icon={IconLayersIntersect} label={isLegal ? "Citations grounded" : "Lots found"} tone="success" value={isLegal ? `${legalDecision?.citations.length ?? 3} citations` : `${lots.length || 3} lots`} />
                    <ReviewItem icon={IconDatabase} label="Run record" tone="neutral" value={savedStatus} />
                    <ReviewItem icon={IconLock} label={handoffLabel} tone={run?.action_payload ? "success" : "warning"} value={handoffStatus} />
                  </div>
                  {isLegal ? (
                    <LegalResearchCard decision={legalDecision} />
                  ) : (
                    <>
                      <div className="mt-4 rounded-2xl border border-[#ffe0bf] bg-[#fff8f1] p-3 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink">Submission deadline</p>
                            <p className="mt-1 text-xs text-muted">{deadlineTime}</p>
                          </div>
                          <span className="rounded-full bg-panel px-2.5 py-1 text-xs font-semibold text-warning">
                            {correctionApplied ? "confirmed" : "needs review"}
                          </span>
                        </div>
                        <button
                          className="mt-3 w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm font-semibold text-ink shadow-panel disabled:cursor-not-allowed disabled:text-muted"
                          disabled={!run || correctionApplied || correctingReview}
                          onClick={() => void applyDeadlineCorrection()}
                          type="button"
                        >
                          {correctionApplied
                            ? "Deadline confirmed"
                            : correctingReview
                              ? "Confirming deadline"
                              : "Confirm deadline"}
                        </button>
                      </div>
                      <div className="mt-4 rounded-2xl border border-line bg-[#fbfcfe] p-3 text-sm">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink">ERP handoff</p>
                            <p className="mt-1 text-xs text-muted">
                              {procurementActionPayload?.idempotency_key
                                ? `Key ${procurementActionPayload.idempotency_key.slice(0, 12)}...`
                                : "Prepare after deadline review"}
                            </p>
                          </div>
                          <span className="rounded-full bg-[#edf3ff] px-2.5 py-1 text-xs font-semibold text-blue">
                            {formatAdapter(procurementActionPayload?.adapter)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          <ActionButton disabled={!canPrepareAction || actionBusy !== null} icon={IconShieldCheck} label={actionBusy === "prepare" ? "Preparing payload" : "Prepare ERP payload"} onClick={() => void runActionStep("prepare")} />
                          <ActionButton disabled={!canApproveAction || actionBusy !== null} icon={IconCircleCheck} label={actionBusy === "approve" ? "Approving handoff" : "Approve handoff"} onClick={() => void runActionStep("approve")} />
                          <ActionButton disabled={!canExecuteAction || actionBusy !== null} icon={IconSend} label={actionBusy === "execute" ? "Sending to ERP" : "Send to ERP"} onClick={() => void runActionStep("execute")} />
                        </div>
                      </div>
                    </>
                  )}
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

          <footer className="border-t border-line bg-panel px-5 py-3">
            <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
              <BottomTab label={isLegal ? "Legal metadata" : "Tender data"} value={`${primaryCount} ${primaryCountLabel}`} />
              <BottomTab label={evidenceLabel} value={`${run?.evidence?.length ?? 0} snippets`} />
              <BottomTab label={handoffLabel} value={handoffStatus} />
              <BottomTab label="Audit trail" value={`${run?.audit_events?.length ?? 0} events`} />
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
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Persisted runs" icon={IconActivity}>
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-[1fr_120px_100px] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted md:grid-cols-[1fr_140px_100px_110px_110px]">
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
                    item.id === selectedRunId ? "bg-[#fff5fa]" : "bg-panel"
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
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Audit trail" icon={IconClipboardCheck}>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
          <Metric label="Run" value={run?.document.publication_number ?? "not loaded"} />
          <Metric label="Status" value={run?.status.replaceAll("_", " ") ?? "pending"} />
          <Metric label="Events" value={`${events.length} events`} />
        </div>
        <div className="space-y-3">
          {events.map((event, index) => (
            <div key={event.id} className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
              <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-[#fff0f7] text-xs font-semibold text-accent">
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
            <div className="rounded-2xl border border-line bg-[#fbfcfe] p-6 text-sm text-muted">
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
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Evals" icon={IconGauge}>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
          <Metric label="Status" value={evalRun?.status ?? "loading"} />
          <Metric label="Samples" value={`${samples.length} TED notices`} />
          <Metric label="Gate" value={evalRun?.status === "passed" ? "passing" : "pending"} />
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 text-sm lg:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.name} className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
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
        <div className="mb-4 rounded-2xl border border-line bg-[#fbfcfe] p-4">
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
                  ? "bg-[#eefbf5] text-success"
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
                  sample.passed ? "bg-[#fff0f7] text-accent" : "bg-[#fff8f2] text-warning"
                }`}
              >
                {sample.publication_number}: {sample.passed ? "match" : "review"}
              </span>
            ))}
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-[120px_80px_90px_1fr] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted md:grid-cols-[140px_80px_90px_120px_120px_1fr]">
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

function LegalResearchCard({ decision }: { decision: LegalDecision | null }) {
  const packet = decision?.research_packet;
  const precedents = decision?.related_precedents ?? [];
  const legalBasis = decision?.legal_basis ?? [];

  return (
    <div className="mt-4 space-y-4 text-sm">
      <div className="rounded-2xl border border-line bg-[#fbfcfe] p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="font-semibold text-ink">Research packet</p>
          <span className="rounded-full bg-[#eefbf5] px-2.5 py-1 text-xs font-semibold text-success">
            generated
          </span>
        </div>
        <p className="leading-6 text-muted">
          {packet?.grounded_summary ?? "Grounded legal summary loading."}
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-[#fbfcfe] p-3">
        <p className="mb-2 font-semibold text-ink">Legal basis</p>
        <div className="flex flex-wrap gap-2">
          {legalBasis.map((basis) => (
            <span key={basis} className="rounded-full bg-[#fff0f7] px-2.5 py-1 text-xs font-semibold text-accent">
              {basis}
            </span>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-[#fbfcfe] p-3">
        <p className="mb-3 font-semibold text-ink">Related precedents</p>
        <div className="space-y-3">
          {precedents.map((precedent) => (
            <div key={precedent.case_id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{precedent.case_id}</span>
                <span className="text-xs text-muted">{Math.round(precedent.relevance_score * 100)}%</span>
              </div>
              <p className="mt-1 leading-5 text-muted">{precedent.reason}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-[#d7ecff] bg-[#f4f9ff] p-3">
        <p className="font-semibold text-ink">Next step</p>
        <p className="mt-1 leading-5 text-muted">
          {packet?.recommended_next_step ?? "Compare related precedents before advising on strategy."}
        </p>
      </div>
    </div>
  );
}

function TopMetric({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold leading-tight text-ink">
        {value}
        {suffix ? <span className="ml-1 text-sm font-medium text-muted">{suffix}</span> : null}
      </p>
    </div>
  );
}

function formatActionStatus(status: ProcurementActionPayload["status"] | undefined) {
  if (status === "prepared") return "payload ready";
  if (status === "approved") return "approved";
  if (status === "executed") return "sent";
  return "not ready";
}

function formatSafetyStatus(status: ProcurementActionPayload["security_scan"]["status"] | undefined) {
  if (status === "passed") return "passed";
  if (status === "blocked") return "blocked";
  return "pending";
}

function formatAdapter(adapter: string | undefined) {
  if (!adapter) return "ERP";
  if (adapter === "mock_erp") return "sample ERP";
  return adapter.replaceAll("_", " ").replace(/\berp\b/i, "ERP");
}

function formatTenderType(procedureType: string | undefined) {
  if (!procedureType) return "open tender";
  return procedureType === "open" ? "open tender" : procedureType.replaceAll("_", " ");
}

function formatWorkflowStage(step: string | undefined) {
  const labels: Record<string, string> = {
    uploaded: "tender loaded",
    selected: "decision selected",
    parsed: "document read",
    normalized: "data cleaned",
    validated: "data checked",
    metadata: "metadata extracted",
    citations: "citations checked",
    precedents: "precedents ranked",
    review: "reviewer check",
    security_scan: "safety check",
    action: "ERP handoff",
    research_packet: "research packet",
    completed: "sent to ERP",
  };
  return step ? labels[step] ?? step.replaceAll("_", " ") : "loading";
}

function shortCaseId(caseId: string) {
  return caseId.replace("BGer ", "");
}

function GuardrailStatus({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "success" | "neutral" | "warning";
}) {
  const dotClass = tone === "success" ? "bg-success" : tone === "warning" ? "bg-warning" : "bg-muted";

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-muted">
        <span className={`size-1.5 rounded-full ${dotClass}`} />
        {label}
      </span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  );
}

function WorkflowTimeline({ steps }: { steps: WorkflowStep[] }) {
  return (
    <div className="rounded-[18px] border border-line bg-[#fcfdff] p-4">
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.id}>
            <WorkflowNode label={step.label} state={step.state} index={index + 1} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function formatNullable(value: number | null | undefined) {
  return value == null ? "not loaded" : `${value}`;
}

function shortRunId(runId: string) {
  return runId.slice(0, 8);
}

function shortPublication(publicationNumber: string) {
  return publicationNumber.replace("-2026", "");
}

function StatusPill({ error, label }: { error: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
        error
          ? "border-[#ffd7bd] bg-[#fff8f2] text-warning"
          : "border-[#ccefdc] bg-[#eefbf5] text-success"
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
  spacious = false,
}: {
  title: string;
  icon: TablerIcon;
  children: ReactNode;
  spacious?: boolean;
}) {
  return (
    <section className={`rounded-[18px] border border-line bg-panel shadow-panel ${spacious ? "p-5" : "p-4"}`}>
      <div className="mb-4 flex items-center gap-2">
        <Icon size={17} stroke={iconStroke} className="text-muted" />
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
      <dd className="rounded-lg bg-[#f6f8fb] px-2 py-1 text-right font-medium">{value}</dd>
    </div>
  );
}

function WorkflowNode({ label, state, index }: { label: string; state: WorkflowState; index?: number }) {
  const markerClass =
    state === "complete"
      ? "border-success bg-success text-white"
      : state === "active"
        ? "border-accent bg-accent text-white"
        : state === "blocked"
          ? "border-warning bg-warning text-white"
          : "border-line bg-panel text-muted";
  const rowClass =
    state === "active"
      ? "border-[#f4bfdb] bg-[#fff7fb]"
      : state === "blocked"
        ? "border-[#ffd7bd] bg-[#fff8f2]"
        : "border-transparent bg-transparent";
  const stateLabel =
    state === "complete" ? "Done" : state === "active" ? "Now" : state === "blocked" ? "Blocked" : "Pending";

  return (
    <div className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm ${rowClass}`}>
      <div className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${markerClass}`}>
        {state === "complete" ? <IconCircleCheck size={16} stroke={iconStroke} /> : index}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{formatWorkflowStageLabel(label)}</p>
        <p className="text-xs text-muted">{stateLabel}</p>
      </div>
    </div>
  );
}

function formatWorkflowStageLabel(label: string) {
  const labels: Record<string, string> = {
    Uploaded: "Tender loaded",
    Parsed: "Document read",
    Normalized: "Data cleaned",
    Validated: "Data checked",
    Review: "Reviewer check",
    "Security Scan": "Safety check",
    Action: "ERP handoff",
    "Decision Selected": "Decision selected",
    "Decision Parsed": "Decision read",
    "Metadata Extracted": "Metadata extracted",
    "Citations Checked": "Citations checked",
    "Precedents Ranked": "Precedents ranked",
    "Research Packet": "Research packet",
  };
  return labels[label] ?? label;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-3">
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
  icon: TablerIcon;
  label: string;
  value: string;
  tone: "success" | "warning" | "neutral";
}) {
  const color = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-muted";

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-[#fbfcfe] p-3 text-sm">
      <div className="flex items-center gap-2">
        <Icon className={color} size={16} stroke={iconStroke} />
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
  icon: TablerIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="flex items-center justify-center gap-2 rounded-xl bg-ink px-3 py-2 text-sm font-semibold text-white shadow-panel disabled:cursor-not-allowed disabled:bg-[#d7dde6] disabled:text-muted"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Icon size={16} stroke={iconStroke} />
      {label}
    </button>
  );
}

function BottomTab({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-line bg-[#fbfcfe] px-3 py-2">
      <span className="font-medium">{label}</span>
      <span className="text-muted">{value}</span>
    </div>
  );
}
