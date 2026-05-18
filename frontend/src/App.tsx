import {
  IconActivity,
  IconBraces,
  IconCircleCheck,
  IconClipboardCheck,
  IconFileText,
  IconGauge,
  IconGitBranch,
  IconLayersIntersect,
  IconLayoutSidebar,
  IconListCheck,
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

type SupplierMatch = {
  catalogue_ref: string;
  supplier_name: string;
  product_label: string;
  score: number;
  matched_signals: string[];
  reason: string;
};

type LotDisplay = {
  lot_id: string;
  review_state: string;
  evidence_count: number;
  document_access_label: string;
  supplier_matches: SupplierMatch[];
};

type ProcurementDisplay = {
  estimated_value: string;
  deadline_label: string;
  deadline_urgency: string;
  category_label: string;
  match_score: number;
  recommended_action: string;
  review_status: string;
  review_reasons: string[];
  queue_note: string;
  lot_reviews: LotDisplay[];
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
  display?: ProcurementDisplay | null;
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
  display?: {
    regeste: string;
    formatted_citation: string;
    citation_confidence: string;
    recommended_action: string;
    research_status: string;
  } | null;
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
  trace_url?: string | null;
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
type ProcurementSurface = "queue" | "detail";
type DetailTabId = "lots" | "evidence" | "bid_packet" | "trace" | "audit";
type BidDecision = "place_bid" | "pass" | null;
type LegalSurface = "search" | "detail";
type LegalTabId = "citations" | "evidence" | "research_packet" | "trace" | "audit";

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
    supplier_match_passed?: boolean | null;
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

type LegalEvalRun = {
  id: string;
  created_at: string;
  status: "passed" | "failed";
  metrics: { name: string; value: number; threshold: number; passed: boolean }[];
  samples: {
    query_id: string;
    query: string;
    expected_case_ids: string[];
    precision_at_3: number;
    recall_at_3: number;
    passed: boolean;
    retrieved_cases: {
      case_id: string;
      court: string;
      score: number;
      relevant: boolean;
      reason: string;
    }[];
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
  { id: "action", label: "Bid packet", state: "pending" },
];

const procurementQueuePlaceholders = [
  {
    id: "demo-sbb-substation",
    authority: "SBB Infrastructure",
    title: "Substation maintenance services for western corridor",
    deadline: "Demo row",
    estimatedValue: "CHF 3.2M",
    category: "Electrical works",
    matchScore: 81,
    reviewStatus: "Screen later",
    recommendation: "Watch",
    note: "Deterministic placeholder, not extracted from a TED sample.",
  },
  {
    id: "demo-zurich-cable",
    authority: "City of Zurich Civil Engineering",
    title: "Cable trench renewal framework agreement",
    deadline: "Demo row",
    estimatedValue: "CHF 1.6M",
    category: "Civil works",
    matchScore: 74,
    reviewStatus: "Low urgency",
    recommendation: "Pass",
    note: "Deterministic placeholder, not extracted from a TED sample.",
  },
  {
    id: "demo-bkw-lines",
    authority: "BKW Energie AG",
    title: "Overhead line inspection and replacement support",
    deadline: "Demo row",
    estimatedValue: "CHF 2.4M",
    category: "Grid services",
    matchScore: 79,
    reviewStatus: "Needs documents",
    recommendation: "Review",
    note: "Deterministic placeholder, not extracted from a TED sample.",
  },
];

const legalSearchPlaceholders = [
  {
    id: "demo-bger-2c-698-2019",
    caseId: "BGer 2C_698/2019",
    court: "Swiss Federal Supreme Court",
    decisionDate: "04 May 2020",
    caseType: "procurement scoring",
    legalBasis: "Art. 9 BV",
    citationStatus: "demo context",
    action: "Compare precedent",
    note: "Deterministic placeholder, not live case-law retrieval.",
  },
  {
    id: "demo-bvger-b-1185-2022",
    caseId: "BVGer B-1185/2022",
    court: "Federal Administrative Court",
    decisionDate: "15 Sep 2022",
    caseType: "award criteria",
    legalBasis: "BoeB / IVoeB",
    citationStatus: "demo context",
    action: "Review relevance",
    note: "Deterministic placeholder, not live case-law retrieval.",
  },
  {
    id: "demo-bge-141-iii-28",
    caseId: "BGE 141 III 28",
    court: "Swiss Federal Supreme Court",
    decisionDate: "20 Jan 2015",
    caseType: "arbitrariness review",
    legalBasis: "Art. 9 BV",
    citationStatus: "demo context",
    action: "Use standard",
    note: "Deterministic placeholder, not live case-law retrieval.",
  },
];

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [run, setRun] = useState<DemoRun | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [evalRun, setEvalRun] = useState<EvalRun | null>(null);
  const [evalComparison, setEvalComparison] = useState<EvalComparisonRun | null>(null);
  const [legalEvalRun, setLegalEvalRun] = useState<LegalEvalRun | null>(null);
  const [activeView, setActiveView] = useState<ViewId>("workbench");
  const [activeDomain, setActiveDomain] = useState<DomainId>("procurement");
  const [procurementSurface, setProcurementSurface] = useState<ProcurementSurface>("queue");
  const [activeDetailTab, setActiveDetailTab] = useState<DetailTabId>("lots");
  const [bidDecision, setBidDecision] = useState<BidDecision>(null);
  const [legalSurface, setLegalSurface] = useState<LegalSurface>("search");
  const [activeLegalTab, setActiveLegalTab] = useState<LegalTabId>("citations");
  const [copiedCitation, setCopiedCitation] = useState(false);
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

  async function fetchLegalEvalRun() {
    const response = await fetch(`${apiBaseUrl}/api/evals/legal/latest`);
    if (!response.ok) {
      throw new Error("Legal eval endpoint returned a non-OK response.");
    }
    return (await response.json()) as LegalEvalRun;
  }

  useEffect(() => {
    let cancelled = false;

    async function loadShellData() {
      try {
        const [healthResponse, runResponse, evalPayload, comparisonPayload, legalEvalPayload] = await Promise.all([
          fetch(`${apiBaseUrl}/health`),
          fetch(`${apiBaseUrl}/api/runs/sample`),
          fetchEvalRun(),
          fetchEvalComparison(),
          fetchLegalEvalRun(),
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
          setLegalEvalRun(legalEvalPayload);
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
      setProcurementSurface(payload.domain === "procurement" ? "detail" : "queue");
      setLegalSurface(payload.domain === "legal" ? "detail" : "search");
      setActiveLegalTab("citations");
      setCopiedCitation(false);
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
      setProcurementSurface(payload.domain === "procurement" ? "detail" : "queue");
      setLegalSurface(payload.domain === "legal" ? "detail" : "search");
      setActiveLegalTab("citations");
      setCopiedCitation(false);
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
      setProcurementSurface("queue");
      setLegalSurface("search");
      setActiveLegalTab("citations");
      setCopiedCitation(false);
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
      setProcurementSurface("detail");
      setLegalSurface("search");
      setActiveLegalTab("citations");
      setCopiedCitation(false);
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
      const [runsPayload, evalPayload, comparisonPayload, legalEvalPayload] = await Promise.all([
        fetchRunSummaries(),
        fetchEvalRun(),
        fetchEvalComparison(),
        fetchLegalEvalRun(),
      ]);
      setRun(payload);
      setRuns(runsPayload);
      setEvalRun(evalPayload);
      setEvalComparison(comparisonPayload);
      setLegalEvalRun(legalEvalPayload);
      setSelectedRunId(payload.id);
      setActiveDomain(payload.domain);
      setApiError(null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "API unavailable");
    } finally {
      setActionBusy(null);
    }
  }

  async function copyLegalCitation() {
    const citation =
      legalDecision?.display?.formatted_citation ?? "BGer 4A_123/2025, Urteil vom 12.11.2025, E. 3.2";
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(citation);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      const textarea = document.createElement("textarea");
      textarea.value = citation;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setCopiedCitation(true);
  }

  const healthLabel = useMemo(() => {
    if (apiError) return "API offline";
    if (!health) return "Checking API";
    return "API online";
  }, [apiError, health]);

  const isLegal = activeDomain === "legal" || run?.domain === "legal";
  const legalDecision = isLegal && run ? (run.extracted_notice as LegalDecision) : null;
  const procurementNotice = !isLegal && run ? (run.extracted_notice as ProcurementNotice) : null;
  const procurementDisplay = procurementNotice?.display ?? null;
  const procurementActionPayload = !isLegal ? (run?.action_payload as ProcurementActionPayload | null | undefined) : null;
  const workflowSteps = run?.workflow_steps ?? fallbackWorkflowSteps;
  const lots = procurementNotice?.lots ?? [];
  const validation = run?.extracted_notice?.validation;
  const navItems = navConfig.map((item) => ({ ...item, active: item.id === activeView }));
  const deadlineLabel = procurementDisplay?.deadline_label ?? lots[0]?.submission_deadline_date ?? "not loaded";
  const estimatedValue = procurementDisplay?.estimated_value ?? "sample value";
  const categoryLabel = procurementDisplay?.category_label ?? procurementNotice?.project.main_cpv ?? "category pending";
  const matchScore = procurementDisplay?.match_score ?? 0;
  const recommendation = procurementDisplay?.recommended_action ?? "Review";
  const reviewStatus = procurementDisplay?.review_status ?? "Needs review";
  const correctionApplied = Boolean(
    run?.audit_events.some((event) => event.event_type === "human_review.correction_applied"),
  );
  const actionStatus = formatActionStatus(procurementActionPayload?.status);
  const safetyStatus = formatSafetyStatus(procurementActionPayload?.security_scan.status);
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
  const handoffLabel = isLegal ? "Research packet" : "Bid packet";
  const handoffStatus = isLegal ? (run?.action_payload ? "generated" : "pending") : actionStatus;
  const legalCitationCount = legalDecision?.citations.length ?? 3;
  const legalCitationStatus =
    legalDecision?.display?.citation_confidence ?? `${legalCitationCount} citations grounded`;
  const legalHeaderTitle = legalSurface === "search" ? "Case Search" : "Case Research";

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
                  {isLegal ? legalHeaderTitle : procurementSurface === "queue" ? "Tender Queue" : "Tender Review"}
                </span>
                <span className="pb-2 text-sm text-muted">
                  {isLegal ? "Swiss case-law research" : procurementSurface === "queue" ? "Procurement opportunities" : "Swissgrid multi-lot tender"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <span>Operator: {run?.operator_name ?? "Demo Operator"}</span>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {activeView === "workbench" ? (
                <div className="grid flex-1 grid-cols-2 gap-4 md:grid-cols-5">
                  <TopMetric label={isLegal ? "Case" : "Estimated value"} value={isLegal ? shortCaseId(primaryDocumentId) : estimatedValue} />
                  <TopMetric
                    label={isLegal ? "Citations grounded" : "Deadline"}
                    value={isLegal ? `${legalCitationCount}/3` : deadlineLabel}
                  />
                  <TopMetric label={isLegal ? "Data checks" : "Match score"} value={isLegal ? (validation?.schema_valid ? "passed" : "pending") : `${matchScore}%`} />
                  <TopMetric label={isLegal ? "Audit trail" : "Recommendation"} value={isLegal ? `${run?.audit_events?.length ?? 0}` : recommendation} />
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
            isLegal ? (
              legalSurface === "search" ? (
                <LegalCaseSearch
                  decision={legalDecision}
                  onOpenCase={() => {
                    setLegalSurface("detail");
                    setActiveLegalTab("citations");
                    setCopiedCitation(false);
                  }}
                  run={run}
                />
              ) : (
                <LegalCaseReview
                  activeTab={activeLegalTab}
                  copiedCitation={copiedCitation}
                  decision={legalDecision}
                  evidence={run?.evidence ?? legalDecision?.evidence ?? []}
                  onBackToSearch={() => setLegalSurface("search")}
                  onCopyCitation={() => void copyLegalCitation()}
                  onSelectTab={setActiveLegalTab}
                  run={run}
                  validation={validation}
                  workflowSteps={workflowSteps}
                />
              )
            ) : procurementSurface === "queue" ? (
              <TenderQueue
                display={procurementDisplay}
                notice={procurementNotice}
                onOpenTender={() => setProcurementSurface("detail")}
                run={run}
              />
            ) : (
              <TenderReview
                actionBusy={actionBusy}
                activeTab={activeDetailTab}
                bidDecision={bidDecision}
                canApproveAction={canApproveAction}
                canExecuteAction={canExecuteAction}
                canPrepareAction={canPrepareAction}
                correctionApplied={correctionApplied}
                correctingReview={correctingReview}
                display={procurementDisplay}
                evidence={run?.evidence ?? []}
                lots={lots}
                notice={procurementNotice}
                onActionStep={(step) => void runActionStep(step)}
                onBackToQueue={() => setProcurementSurface("queue")}
                onDecision={setBidDecision}
                onReviewPositions={() => void applyDeadlineCorrection()}
                onSelectTab={setActiveDetailTab}
                payload={procurementActionPayload ?? null}
                run={run}
                validation={validation}
                workflowSteps={workflowSteps}
              />
            )
          ) : activeView === "runs" ? (
            <RunsView
              runs={runs}
              selectedRunId={selectedRunId}
              onSelect={(runId) => void loadRunDetail(runId)}
            />
          ) : activeView === "audit" ? (
            <AuditView run={run} />
          ) : (
            <EvalsView evalRun={evalRun} evalComparison={evalComparison} legalEvalRun={legalEvalRun} />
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

function TenderQueue({
  display,
  notice,
  onOpenTender,
  run,
}: {
  display: ProcurementDisplay | null;
  notice: ProcurementNotice | null;
  onOpenTender: () => void;
  run: DemoRun | null;
}) {
  const realRow = {
    id: run?.id ?? "sample-swissgrid",
    authority: notice?.buyer.name ?? "Swissgrid AG - Engineering & Construction",
    title: run?.document_title ?? "TR1570, 220kV Muehleberg-St-Triphon",
    deadline: display?.deadline_label ?? "24 Apr 2026",
    estimatedValue: display?.estimated_value ?? "CHF 4.8M",
    category: display?.category_label ?? notice?.project.main_cpv ?? "High-voltage line works",
    matchScore: display?.match_score ?? 86,
    reviewStatus: display?.review_status ?? "Positions need review",
    recommendation: display?.recommended_action ?? "Place bid",
    note: display?.queue_note ?? "Deterministic TED fixture row for the portfolio demo.",
    topSupplier: topSupplierMatch(display)?.supplier_name ?? "Catalogue pending",
  };

  return (
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Tender Queue" icon={IconListCheck} spacious>
        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-5">
          <HeroNumber label="Estimated value" value={realRow.estimatedValue} />
          <HeroNumber label="Deadline" value={realRow.deadline} helper={display?.deadline_urgency ?? "sample deadline"} tone="warning" />
          <HeroNumber label="Match score" value={`${realRow.matchScore}%`} helper="demo scoring" tone="success" />
          <HeroNumber label="Recommendation" value={realRow.recommendation} />
          <HeroNumber label="Top supplier" value={shortSupplierName(realRow.topSupplier)} helper="catalogue match" />
        </div>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Active tender review queue</h2>
            <p className="mt-1 text-sm text-muted">
              Sample-backed Swissgrid tender plus deterministic placeholder rows for portfolio context.
            </p>
          </div>
          <button
            className="flex w-fit items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white shadow-panel"
            onClick={onOpenTender}
            type="button"
          >
            <IconPlayerPlay size={16} stroke={iconStroke} />
            Open Swissgrid tender
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-[1.2fr_1.7fr_120px_120px_130px_90px_130px_130px] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
            <span>Authority</span>
            <span>Tender title</span>
            <span>Deadline</span>
            <span>Estimated value</span>
            <span>CPV / category</span>
            <span>Match</span>
            <span>Review status</span>
            <span>Recommended action</span>
          </div>
          <button
            className="grid w-full grid-cols-[1.2fr_1.7fr_120px_120px_130px_90px_130px_130px] gap-3 border-t border-line bg-panel px-4 py-4 text-left text-sm transition hover:bg-[#fff7fb]"
            onClick={onOpenTender}
            type="button"
          >
            <span className="font-semibold">{realRow.authority}</span>
            <span>
              <span className="block font-medium">{realRow.title}</span>
              <span className="mt-1 block text-xs text-muted">{realRow.note}</span>
            </span>
            <span className="font-semibold text-warning">{realRow.deadline}</span>
            <span className="font-semibold">{realRow.estimatedValue}</span>
            <span className="text-muted">{realRow.category}</span>
            <span className="font-semibold text-success">{realRow.matchScore}%</span>
            <span>{realRow.reviewStatus}</span>
            <span className="font-semibold text-accent">{realRow.recommendation}</span>
          </button>
          {procurementQueuePlaceholders.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[1.2fr_1.7fr_120px_120px_130px_90px_130px_130px] gap-3 border-t border-line bg-panel px-4 py-4 text-sm text-muted"
            >
              <span className="font-medium text-ink">{row.authority}</span>
              <span>
                <span className="block text-ink">{row.title}</span>
                <span className="mt-1 block text-xs">{row.note}</span>
              </span>
              <span>{row.deadline}</span>
              <span>{row.estimatedValue}</span>
              <span>{row.category}</span>
              <span>{row.matchScore}%</span>
              <span>{row.reviewStatus}</span>
              <span>{row.recommendation}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function TenderReview({
  actionBusy,
  activeTab,
  bidDecision,
  canApproveAction,
  canExecuteAction,
  canPrepareAction,
  correctionApplied,
  correctingReview,
  display,
  evidence,
  lots,
  notice,
  onActionStep,
  onBackToQueue,
  onDecision,
  onReviewPositions,
  onSelectTab,
  payload,
  run,
  validation,
  workflowSteps,
}: {
  actionBusy: "prepare" | "approve" | "execute" | null;
  activeTab: DetailTabId;
  bidDecision: BidDecision;
  canApproveAction: boolean;
  canExecuteAction: boolean;
  canPrepareAction: boolean;
  correctionApplied: boolean;
  correctingReview: boolean;
  display: ProcurementDisplay | null;
  evidence: EvidenceSnippet[];
  lots: Lot[];
  notice: ProcurementNotice | null;
  onActionStep: (step: "prepare" | "approve" | "execute") => void;
  onBackToQueue: () => void;
  onDecision: (decision: BidDecision) => void;
  onReviewPositions: () => void;
  onSelectTab: (tab: DetailTabId) => void;
  payload: ProcurementActionPayload | null;
  run: DemoRun | null;
  validation: ValidationMetadata | undefined;
  workflowSteps: WorkflowStep[];
}) {
  const title = run?.document_title ?? "TR1570, 220kV Muehleberg-St-Triphon";
  const buyer = notice?.buyer.name ?? "Swissgrid AG - Engineering & Construction";
  const estimatedValue = display?.estimated_value ?? "CHF 4.8M";
  const deadline = display?.deadline_label ?? lots[0]?.submission_deadline_date ?? "24 Apr 2026";
  const recommendation = display?.recommended_action ?? "Place bid";
  const reviewReasons = display?.review_reasons ?? ["Review positions before preparing a bid packet."];
  const topMatch = topSupplierMatch(display);
  const tabs: { id: DetailTabId; label: string; value: string }[] = [
    { id: "lots", label: "Lots", value: `${lots.length || 3}` },
    { id: "evidence", label: "Evidence", value: `${evidence.length}` },
    { id: "bid_packet", label: "Bid packet", value: payload ? formatActionStatus(payload.status) : "not prepared" },
    { id: "trace", label: "Trace", value: `${workflowSteps.filter((step) => step.state === "complete").length}/${workflowSteps.length}` },
    { id: "audit", label: "Audit", value: `${run?.audit_events.length ?? 0}` },
  ];

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 bg-[#fbfbfc] p-4 xl:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Panel title="Active tender" icon={IconFileText} spacious>
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <button
                className="mb-3 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={onBackToQueue}
                type="button"
              >
                Back to Tender Queue
              </button>
              <h2 className="text-2xl font-semibold leading-tight">{title}</h2>
              <p className="mt-2 text-sm text-muted">{buyer}</p>
            </div>
            <span className="w-fit rounded-full bg-[#fff0f7] px-3 py-1.5 text-sm font-semibold text-accent">
              {recommendation}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-5">
            <HeroNumber label="Estimated value" value={estimatedValue} />
            <HeroNumber label="Deadline" value={deadline} helper={display?.deadline_urgency ?? "sample deadline"} tone="warning" />
            <HeroNumber label="Match score" value={`${display?.match_score ?? 86}%`} helper="demo scoring" tone="success" />
            <HeroNumber label="Review status" value={display?.review_status ?? "Positions need review"} />
            <HeroNumber label="Supplier match" value={topMatch ? `${topMatch.score}%` : "pending"} helper={topMatch?.supplier_name ?? "catalogue"} tone="success" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 2xl:grid-cols-5">
            <Metric label="Category" value={display?.category_label ?? notice?.project.main_cpv ?? "High-voltage line works"} />
            <Metric label="Publication" value={run?.document.publication_number ?? "143002-2026"} />
            <Metric label="Lots" value={`${lots.length || 3} positions`} />
            <Metric label="Source" value={run?.document.source_available ? "source PDF" : "sample fixture"} />
            <Metric label="Top supplier" value={topMatch?.supplier_name ?? "Catalogue pending"} />
          </div>
        </Panel>

        <Panel title="Lots and positions" icon={IconLayersIntersect} spacious>
          <PositionsTable display={display} lots={lots} />
        </Panel>

        <Panel title="Review details" icon={IconListCheck} spacious>
          <div className="mb-4 flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                  activeTab === tab.id
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-panel text-muted hover:text-ink"
                }`}
                onClick={() => onSelectTab(tab.id)}
                type="button"
              >
                {tab.label} <span className="ml-1 opacity-80">{tab.value}</span>
              </button>
            ))}
          </div>
          <DetailTabPanel
            activeTab={activeTab}
            display={display}
            evidence={evidence}
            lots={lots}
            payload={payload}
            run={run}
            validation={validation}
            workflowSteps={workflowSteps}
          />
        </Panel>
      </div>

      <Panel title="Bid decision" icon={IconShieldCheck}>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={`rounded-xl border px-3 py-3 text-sm font-semibold ${
              bidDecision === "place_bid" ? "border-ink bg-ink text-white" : "border-line bg-panel text-ink"
            }`}
            onClick={() => onDecision("place_bid")}
            type="button"
          >
            Place bid
          </button>
          <button
            className={`rounded-xl border px-3 py-3 text-sm font-semibold ${
              bidDecision === "pass" ? "border-ink bg-ink text-white" : "border-line bg-panel text-ink"
            }`}
            onClick={() => onDecision("pass")}
            type="button"
          >
            Pass
          </button>
        </div>
        <div className="mt-4 rounded-2xl border border-[#ffe0bf] bg-[#fff8f1] p-3 text-sm">
          <p className="font-semibold text-ink">Why review</p>
          <ul className="mt-2 space-y-2 text-muted">
            {reviewReasons.map((reason) => (
              <li key={reason}>- {reason}</li>
            ))}
          </ul>
        </div>
        <div className="mt-4 rounded-2xl border border-line bg-[#fbfcfe] p-3 text-sm">
          <p className="font-semibold text-ink">Bid packet sequence</p>
          <p className="mt-1 text-xs text-muted">
            {payload?.idempotency_key ? `Idempotency ${payload.idempotency_key.slice(0, 12)}...` : "Review positions before preparing a packet."}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2">
            <ActionButton disabled={!run || correctionApplied || correctingReview} icon={IconListCheck} label={correctionApplied ? "Positions reviewed" : correctingReview ? "Reviewing positions" : "Review positions"} onClick={onReviewPositions} />
            <ActionButton disabled={!canPrepareAction || actionBusy !== null || bidDecision === "pass"} icon={IconShieldCheck} label={actionBusy === "prepare" ? "Preparing bid packet" : "Prepare bid packet"} onClick={() => onActionStep("prepare")} />
            <ActionButton disabled={!canApproveAction || actionBusy !== null || bidDecision === "pass"} icon={IconCircleCheck} label={actionBusy === "approve" ? "Submitting for approval" : "Submit for approval"} onClick={() => onActionStep("approve")} />
            <ActionButton disabled={!canExecuteAction || actionBusy !== null || bidDecision === "pass"} icon={IconSend} label={actionBusy === "execute" ? "Sending to ERP" : "Send to ERP"} onClick={() => onActionStep("execute")} />
          </div>
        </div>
      </Panel>
    </div>
  );
}

function LegalCaseSearch({
  decision,
  onOpenCase,
  run,
}: {
  decision: LegalDecision | null;
  onOpenCase: () => void;
  run: DemoRun | null;
}) {
  const display = decision?.display;
  const realRow = {
    id: run?.id ?? "sample-bger-4a-123-2025",
    caseId: decision?.case_id ?? "BGer 4A_123/2025",
    court: decision?.court ?? "Swiss Federal Supreme Court",
    decisionDate: decision?.decision_date ? formatDate(decision.decision_date) : "12 Nov 2025",
    caseType: decision?.case_type ?? "public procurement appeal",
    legalBasis: decision?.legal_basis.slice(0, 2).join(", ") ?? "Art. 9 BV, Art. 53 IVoeB",
    citationStatus: display?.citation_confidence ?? `${decision?.citations.length ?? 3}/3 citations grounded`,
    action: display?.recommended_action ?? "Prepare research packet",
    note: "Deterministic Swiss Federal Supreme Court fixture for the portfolio demo.",
  };

  return (
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Case Search" icon={IconSearch} spacious>
        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-4">
          <LegalSearchMetric label="Case" value={shortCaseId(realRow.caseId)} />
          <LegalSearchMetric label="Court" value="BGer" helper={realRow.court} />
          <LegalSearchMetric label="Citations" value={realRow.citationStatus} tone="success" />
          <LegalSearchMetric label="Next action" value="Prepare packet" helper="Research packet" />
        </div>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Swiss case-law intake</h2>
            <p className="mt-1 text-sm text-muted">
              Search by case ID, citation, legal basis, or procurement-law issue. Demo rows are deterministic.
            </p>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel lg:w-[420px]">
            <IconSearch size={18} stroke={iconStroke} className="shrink-0 text-muted" />
            <input
              aria-label="Search Swiss case law"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
              defaultValue="public procurement scoring Art. 9 BV"
              type="search"
            />
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-[130px_minmax(210px,1.1fr)_112px_minmax(120px,0.8fr)_120px_130px_130px] gap-3 bg-[#f8f9fb] px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted">
            <span>Case ID</span>
            <span>Court</span>
            <span>Decision date</span>
            <span>Case type</span>
            <span>Legal basis</span>
            <span>Citation status</span>
            <span>Research action</span>
          </div>
          <button
            className="grid w-full grid-cols-[130px_minmax(210px,1.1fr)_112px_minmax(120px,0.8fr)_120px_130px_130px] gap-3 border-t border-line bg-panel px-4 py-4 text-left text-[13px] leading-5 transition hover:bg-[#fff7fb]"
            onClick={onOpenCase}
            type="button"
          >
            <span className="font-semibold">{realRow.caseId}</span>
            <span>
              <span className="block font-medium">{realRow.court}</span>
              <span className="mt-1 block text-xs text-muted">{realRow.note}</span>
            </span>
            <span>{realRow.decisionDate}</span>
            <span className="text-muted">{realRow.caseType}</span>
            <span className="text-muted">{realRow.legalBasis}</span>
            <span className="font-semibold text-success">{realRow.citationStatus}</span>
            <span className="font-semibold text-accent">{realRow.action}</span>
          </button>
          {legalSearchPlaceholders.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[130px_minmax(210px,1.1fr)_112px_minmax(120px,0.8fr)_120px_130px_130px] gap-3 border-t border-line bg-panel px-4 py-4 text-[13px] leading-5 text-muted"
            >
              <span className="font-medium text-ink">{row.caseId}</span>
              <span>
                <span className="block text-ink">{row.court}</span>
                <span className="mt-1 block text-xs">{row.note}</span>
              </span>
              <span>{row.decisionDate}</span>
              <span>{row.caseType}</span>
              <span>{row.legalBasis}</span>
              <span>{row.citationStatus}</span>
              <span>{row.action}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function LegalCaseReview({
  activeTab,
  copiedCitation,
  decision,
  evidence,
  onBackToSearch,
  onCopyCitation,
  onSelectTab,
  run,
  validation,
  workflowSteps,
}: {
  activeTab: LegalTabId;
  copiedCitation: boolean;
  decision: LegalDecision | null;
  evidence: EvidenceSnippet[];
  onBackToSearch: () => void;
  onCopyCitation: () => void;
  onSelectTab: (tab: LegalTabId) => void;
  run: DemoRun | null;
  validation: ValidationMetadata | undefined;
  workflowSteps: WorkflowStep[];
}) {
  const display = decision?.display;
  const citations = decision?.citations ?? [];
  const precedents = decision?.related_precedents ?? [];
  const legalBasis = decision?.legal_basis ?? [];
  const tabs: { id: LegalTabId; label: string; value: string }[] = [
    { id: "citations", label: "Citations", value: `${citations.length}` },
    { id: "evidence", label: "Evidence", value: `${evidence.length}` },
    { id: "research_packet", label: "Research packet", value: run?.action_payload ? "generated" : "ready" },
    { id: "trace", label: "Trace", value: `${workflowSteps.filter((step) => step.state === "complete").length}/${workflowSteps.length}` },
    { id: "audit", label: "Audit", value: `${run?.audit_events.length ?? 0}` },
  ];

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 bg-[#fbfbfc] p-4 xl:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Panel title="Active case" icon={IconFileText} spacious>
          <button
            className="mb-3 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
            onClick={onBackToSearch}
            type="button"
          >
            Back to Case Search
          </button>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <HeroNumber label="Case" value={shortCaseId(decision?.case_id ?? "BGer 4A_123/2025")} />
            <HeroNumber label="Court" value="BGer" helper={decision?.court ?? "Swiss Federal Supreme Court"} />
            <HeroNumber label="Decision date" value={decision?.decision_date ? formatDate(decision.decision_date) : "12 Nov 2025"} />
            <HeroNumber label="Citation status" value={display?.citation_confidence ?? `${citations.length} citations grounded`} tone="success" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
            <Metric label="Outcome" value={decision?.outcome ?? "not loaded"} />
            <Metric label="Case type" value={decision?.case_type ?? "public procurement appeal"} />
            <Metric label="Research status" value={display?.research_status ?? "Ready for precedent review"} />
          </div>
          <div className="mt-5 rounded-[18px] border border-[#d7ecff] bg-[#f4f9ff] p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Regeste</p>
            <p className="mt-3 text-lg font-medium leading-8 text-ink">
              {display?.regeste ?? decision?.summary ?? "Regeste loading from the legal fixture."}
            </p>
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <Panel title="Parties and legal basis" icon={IconBraces}>
            <div className="space-y-3">
              {(decision?.parties ?? []).map((party) => (
                <div key={`${party.role}-${party.name}`} className="rounded-2xl border border-line bg-[#fbfcfe] p-3 text-sm">
                  <p className="font-semibold">{party.role}</p>
                  <p className="mt-1 text-muted">{party.name}</p>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-1">
                {legalBasis.map((basis) => (
                  <span key={basis} className="rounded-full bg-[#fff0f7] px-2.5 py-1 text-xs font-semibold text-accent">
                    {basis}
                  </span>
                ))}
              </div>
            </div>
          </Panel>
          <Panel title="Related precedents" icon={IconLayersIntersect}>
            <div className="space-y-3">
              {precedents.map((precedent) => (
                <div key={precedent.case_id} className="rounded-2xl border border-line bg-[#fbfcfe] p-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{precedent.case_id}</p>
                      <p className="mt-1 text-xs text-muted">
                        {precedent.court} - {formatDate(precedent.decision_date)}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#eefbf5] px-2.5 py-1 text-xs font-semibold text-success">
                      {Math.round(precedent.relevance_score * 100)}%
                    </span>
                  </div>
                  <p className="mt-3 font-medium text-ink">{precedent.citation}</p>
                  <p className="mt-1 leading-5 text-muted">{precedent.reason}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <Panel title="Research details" icon={IconListCheck} spacious>
          <div className="mb-4 flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                  activeTab === tab.id
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-panel text-muted hover:text-ink"
                }`}
                onClick={() => onSelectTab(tab.id)}
                type="button"
              >
                {tab.label} <span className="ml-1 opacity-80">{tab.value}</span>
              </button>
            ))}
          </div>
          <LegalDetailTabPanel
            activeTab={activeTab}
            decision={decision}
            evidence={evidence}
            run={run}
            validation={validation}
            workflowSteps={workflowSteps}
          />
        </Panel>
      </div>

      <Panel title="Research actions" icon={IconShieldCheck}>
        <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
          <p className="font-semibold text-ink">{display?.recommended_action ?? "Prepare research packet"}</p>
          <p className="mt-2 leading-6 text-muted">
            Use the deterministic fixture to inspect grounded citations, precedent fit, and a packet-ready summary.
          </p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2">
          <ActionButton disabled={false} icon={IconSearch} label="Find precedents" onClick={() => onSelectTab("research_packet")} />
          <ActionButton disabled={false} icon={IconCircleCheck} label="Check citations" onClick={() => onSelectTab("citations")} />
          <ActionButton disabled={false} icon={IconShieldCheck} label="Prepare research packet" onClick={() => onSelectTab("research_packet")} />
          <ActionButton
            disabled={false}
            icon={IconClipboardCheck}
            label={copiedCitation ? "Citation copied" : "Copy citation"}
            onClick={onCopyCitation}
          />
        </div>
        <div className="mt-4 rounded-2xl border border-[#d7ecff] bg-[#f4f9ff] p-3 text-sm">
          <p className="font-semibold text-ink">Citation format</p>
          <p className="mt-2 leading-6 text-muted">
            {display?.formatted_citation ?? "BGer 4A_123/2025, Urteil vom 12.11.2025, E. 3.2"}
          </p>
        </div>
      </Panel>
    </div>
  );
}

function HeroNumber({
  helper,
  label,
  tone = "neutral",
  value,
}: {
  helper?: string;
  label: string;
  tone?: "neutral" | "success" | "warning";
  value: string;
}) {
  const toneClass = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-ink";

  return (
    <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-2 text-3xl font-semibold leading-none ${toneClass}`}>{value}</p>
      {helper ? <p className="mt-2 text-xs text-muted">{helper}</p> : null}
    </div>
  );
}

function LegalSearchMetric({
  helper,
  label,
  tone = "neutral",
  value,
}: {
  helper?: string;
  label: string;
  tone?: "neutral" | "success";
  value: string;
}) {
  const toneClass = tone === "success" ? "text-success" : "text-ink";

  return (
    <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold leading-tight ${toneClass}`}>{value}</p>
      {helper ? <p className="mt-1 text-xs leading-5 text-muted">{helper}</p> : null}
    </div>
  );
}

function PositionsTable({ display, lots }: { display: ProcurementDisplay | null; lots: Lot[] }) {
  const lotReviewById = new Map((display?.lot_reviews ?? []).map((review) => [review.lot_id, review]));

  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="grid grid-cols-[1.45fr_96px_120px_150px_150px_110px_80px] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
        <span>Position</span>
        <span>CPV</span>
        <span>Deadline</span>
        <span>Documents</span>
        <span>Supplier match</span>
        <span>Review</span>
        <span>Evidence</span>
      </div>
      <div className="divide-y divide-line">
        {lots.map((lot) => {
          const review = lotReviewById.get(lot.id);
          const supplierMatch = review?.supplier_matches[0];
          return (
            <div
              key={lot.id}
              className="grid grid-cols-[1.45fr_96px_120px_150px_150px_110px_80px] gap-3 bg-panel px-4 py-4 text-sm"
            >
              <span>
                <span className="block font-semibold">{lot.id}</span>
                <span className="mt-1 block text-muted">{pickTitle(lot.title)}</span>
              </span>
              <span className="text-muted">{lot.main_cpv}</span>
              <span className="font-medium">{formatDate(lot.submission_deadline_date)}</span>
              <span className="text-muted">
                {review?.document_access_label ?? (lot.document_access_restricted ? "Restricted SIMAP" : "Open access")}
              </span>
              <span>
                <span className="block font-semibold text-success">
                  {supplierMatch ? `${supplierMatch.score}%` : "pending"}
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {supplierMatch?.supplier_name ?? "Catalogue match"}
                </span>
              </span>
              <span className={review?.review_state === "Needs review" ? "font-semibold text-warning" : "font-semibold text-success"}>
                {review?.review_state ?? "Ready"}
              </span>
              <span className="text-muted">{review?.evidence_count ?? 1}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DetailTabPanel({
  activeTab,
  display,
  evidence,
  lots,
  payload,
  run,
  validation,
  workflowSteps,
}: {
  activeTab: DetailTabId;
  display: ProcurementDisplay | null;
  evidence: EvidenceSnippet[];
  lots: Lot[];
  payload: ProcurementActionPayload | null;
  run: DemoRun | null;
  validation: ValidationMetadata | undefined;
  workflowSteps: WorkflowStep[];
}) {
  if (activeTab === "lots") {
    return <PositionsTable display={display} lots={lots} />;
  }

  if (activeTab === "evidence") {
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {evidence.map((snippet) => (
          <div key={snippet.id} className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="font-semibold">{snippet.label}</p>
              <span className="text-xs text-muted">{snippet.page ? `p. ${snippet.page}` : "fixture"}</span>
            </div>
            <p className="leading-6 text-muted">{snippet.text}</p>
          </div>
        ))}
      </div>
    );
  }

  if (activeTab === "bid_packet") {
    return payload ? (
      <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
        <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <Metric label="Packet status" value={formatActionStatus(payload.status)} />
          <Metric label="Adapter" value={formatAdapter(payload.adapter)} />
          <Metric label="Idempotency" value={`${payload.idempotency_key.slice(0, 12)}...`} />
        </div>
        <pre className="max-h-72 overflow-auto rounded-2xl bg-[#f6f8fb] p-4 text-xs leading-5 text-ink">
          {JSON.stringify(
            {
              publication_number: payload.publication_number,
              lots: payload.lots,
              security_scan: payload.security_scan,
              approval: payload.approval,
              execution: payload.execution,
            },
            null,
            2,
          )}
        </pre>
      </div>
    ) : (
      <div className="rounded-2xl border border-line bg-[#fbfcfe] p-6 text-sm text-muted">
        Prepare bid packet to preview the mock ERP payload.
      </div>
    );
  }

  if (activeTab === "trace") {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px]">
        <WorkflowTimeline steps={workflowSteps} />
        <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <IconPlayerPlay size={16} stroke={iconStroke} />
            Current stage: {formatWorkflowStage(run?.current_step)}
          </p>
          <div className="space-y-3 text-sm">
            <Metric label="Schema" value={validation?.schema_valid ? "valid" : "pending"} />
            <Metric label="Parser" value={validation?.parser ?? "pymupdf+cleanup"} />
            <Metric label="Provider" value={validation?.provider ?? "fake"} />
            <TraceExport traceUrl={run?.trace_url} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {(run?.audit_events ?? []).map((event, index) => (
        <div key={event.id} className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{index + 1}. {event.event_type}</span>
            <span className="text-xs text-muted">{event.actor}</span>
          </div>
          <p className="mt-2 leading-6 text-muted">{event.message}</p>
        </div>
      ))}
    </div>
  );
}

function LegalDetailTabPanel({
  activeTab,
  decision,
  evidence,
  run,
  validation,
  workflowSteps,
}: {
  activeTab: LegalTabId;
  decision: LegalDecision | null;
  evidence: EvidenceSnippet[];
  run: DemoRun | null;
  validation: ValidationMetadata | undefined;
  workflowSteps: WorkflowStep[];
}) {
  if (activeTab === "citations") {
    return (
      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="grid grid-cols-[1.3fr_120px_110px_120px] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
          <span>Citation</span>
          <span>Type</span>
          <span>Status</span>
          <span>Evidence</span>
        </div>
        <div className="divide-y divide-line">
          {(decision?.citations ?? []).map((citation) => (
            <div
              key={citation.id}
              className="grid grid-cols-[1.3fr_120px_110px_120px] gap-3 bg-panel px-4 py-4 text-sm"
            >
              <span className="font-semibold">{citation.citation}</span>
              <span className="text-muted">{citation.kind}</span>
              <span className={citation.grounded ? "font-semibold text-success" : "font-semibold text-warning"}>
                {citation.grounded ? "grounded" : "review"}
              </span>
              <span className="text-muted">{citation.evidence_id}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === "evidence") {
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {evidence.map((snippet) => (
          <div key={snippet.id} className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="font-semibold">{snippet.label}</p>
              <span className="text-xs text-muted">{snippet.page ? `p. ${snippet.page}` : "fixture"}</span>
            </div>
            <p className="leading-6 text-muted">{snippet.text}</p>
          </div>
        ))}
      </div>
    );
  }

  if (activeTab === "research_packet") {
    const packet = decision?.research_packet;
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
          <p className="font-semibold text-ink">Grounded summary</p>
          <p className="mt-2 leading-6 text-muted">
            {packet?.grounded_summary ?? "Grounded legal summary loading."}
          </p>
          <p className="mt-4 font-semibold text-ink">Citation check</p>
          <p className="mt-2 leading-6 text-muted">
            {packet?.citation_check_status ?? "Citation check pending."}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
          <p className="font-semibold text-ink">Key questions</p>
          <ul className="mt-2 space-y-2 text-muted">
            {(packet?.key_questions ?? []).map((question) => (
              <li key={question}>- {question}</li>
            ))}
          </ul>
          <p className="mt-4 font-semibold text-ink">Recommended next step</p>
          <p className="mt-2 leading-6 text-muted">
            {packet?.recommended_next_step ?? "Compare related precedents before advising on strategy."}
          </p>
        </div>
      </div>
    );
  }

  if (activeTab === "trace") {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px]">
        <WorkflowTimeline steps={workflowSteps} />
        <div className="rounded-2xl border border-line bg-[#fbfcfe] p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <IconPlayerPlay size={16} stroke={iconStroke} />
            Current stage: {formatWorkflowStage(run?.current_step)}
          </p>
          <div className="space-y-3 text-sm">
            <Metric label="Schema" value={validation?.schema_valid ? "valid" : "pending"} />
            <Metric label="Parser" value={validation?.parser ?? "fixture+citation-check"} />
            <Metric label="Provider" value={validation?.provider ?? "fake"} />
            <TraceExport traceUrl={run?.trace_url} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {(run?.audit_events ?? []).map((event, index) => (
        <div key={event.id} className="rounded-2xl border border-line bg-[#fbfcfe] p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">
              {index + 1}. {event.event_type}
            </span>
            <span className="text-xs text-muted">{event.actor}</span>
          </div>
          <p className="mt-2 leading-6 text-muted">{event.message}</p>
        </div>
      ))}
    </div>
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
  legalEvalRun,
}: {
  evalRun: EvalRun | null;
  evalComparison: EvalComparisonRun | null;
  legalEvalRun: LegalEvalRun | null;
}) {
  const metrics = evalRun?.metrics ?? [];
  const samples = evalRun?.samples ?? [];
  const comparisonMetrics = evalComparison?.metrics ?? [];
  const comparisonSamples = evalComparison?.samples ?? [];
  const legalMetrics = legalEvalRun?.metrics ?? [];
  const legalSamples = legalEvalRun?.samples ?? [];

  return (
    <div className="flex-1 bg-[#fbfbfc] p-4">
      <Panel title="Evals" icon={IconGauge} spacious>
        <div className="mb-5 flex flex-col gap-2">
          <h2 className="text-2xl font-semibold">Domain eval gates</h2>
          <p className="text-sm text-muted">
            Procurement checks extraction and supplier matching; Legal checks retrieval and citation grounding.
          </p>
        </div>
        <div className="mb-6 rounded-[18px] border border-line bg-panel p-4">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Procurement extraction and action gate</p>
              <p className="mt-1 text-xs text-muted">TED XML baseline, supplier catalogue match, and fake-provider comparison.</p>
            </div>
            <span className={`w-fit rounded px-2 py-1 text-xs font-medium ${evalRun?.status === "passed" ? "bg-[#eefbf5] text-success" : "bg-[#fff8f2] text-warning"}`}>
              {evalRun?.status ?? "pending"}
            </span>
          </div>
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
                  {sample.supplier_match_passed === true ? " + supplier match" : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
        </div>

        <div className="rounded-[18px] border border-line bg-panel p-4">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Legal retrieval and citation gate</p>
              <p className="mt-1 text-xs text-muted">
                Small committed Swiss case-law corpus with deterministic lexical retrieval.
              </p>
            </div>
            <span className={`w-fit rounded px-2 py-1 text-xs font-medium ${legalEvalRun?.status === "passed" ? "bg-[#eefbf5] text-success" : "bg-[#fff8f2] text-warning"}`}>
              {legalEvalRun?.status ?? "pending"}
            </span>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
            {legalMetrics.map((metric) => (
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
            {legalMetrics.length === 0 ? <Metric label="Legal eval" value="loading" /> : null}
          </div>
          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="grid grid-cols-[1.2fr_100px_100px_1.4fr] gap-3 bg-[#f8f9fb] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
              <span>Query</span>
              <span>P@3</span>
              <span>R@3</span>
              <span>Top retrieved cases</span>
            </div>
            <div className="divide-y divide-line">
              {legalSamples.map((sample) => (
                <div
                  key={sample.query_id}
                  className="grid grid-cols-[1.2fr_100px_100px_1.4fr] gap-3 bg-panel px-4 py-4 text-sm"
                >
                  <span>
                    <span className="block font-medium">{sample.query}</span>
                    <span className="mt-1 block text-xs text-muted">{sample.query_id}</span>
                  </span>
                  <span className={sample.passed ? "font-semibold text-success" : "font-semibold text-warning"}>
                    {sample.precision_at_3}
                  </span>
                  <span className={sample.passed ? "font-semibold text-success" : "font-semibold text-warning"}>
                    {sample.recall_at_3}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    {sample.retrieved_cases.map((item) => (
                      <span
                        key={`${sample.query_id}-${item.case_id}`}
                        className={`rounded px-2 py-1 text-xs font-medium ${item.relevant ? "bg-[#eefbf5] text-success" : "bg-[#f6f8fb] text-muted"}`}
                      >
                        {item.case_id} {item.relevant ? "relevant" : "context"}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Panel>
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
    action: "bid packet",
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

function pickTitle(title: Record<string, string>) {
  return title.FRA ?? title.DEU ?? Object.values(title)[0] ?? "Untitled position";
}

function topSupplierMatch(display: ProcurementDisplay | null) {
  const matches = (display?.lot_reviews ?? []).flatMap((review) => review.supplier_matches ?? []);
  return [...matches].sort((a, b) => b.score - a.score)[0] ?? null;
}

function shortSupplierName(name: string) {
  return name.replace("Alpine Grid Services AG", "Alpine Grid").replace("Helvetic Insulator Works", "Helvetic Insulators");
}

function formatDate(value: string) {
  if (!value) return "not loaded";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function shortRunId(runId: string) {
  return runId.slice(0, 8);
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
    Action: "Bid packet",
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

function TraceExport({ traceUrl }: { traceUrl?: string | null }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-3">
      <p className="text-xs text-muted">Trace export</p>
      {traceUrl ? (
        <a
          className="mt-1 block text-sm font-semibold text-accent underline-offset-4 hover:underline"
          href={traceUrl}
          rel="noreferrer"
          target="_blank"
        >
          Open Langfuse trace
        </a>
      ) : (
        <p className="mt-1 text-sm font-semibold">Local trace only</p>
      )}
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
