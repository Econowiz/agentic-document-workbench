from datetime import datetime, timezone
import json
from pathlib import Path
import re

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.parser import REPO_ROOT


LEGAL_RETRIEVAL_GOLD_PATH = REPO_ROOT / "data" / "gold" / "legal_retrieval_gold.json"
TOKEN_PATTERN = re.compile(r"[a-z0-9]+", re.IGNORECASE)


class LegalEvalMetric(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    value: float
    threshold: float
    passed: bool


class LegalCorpusRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    case_id: str
    court: str
    decision_date: str
    case_type: str
    legal_basis: list[str]
    summary: str
    citations: list[str]
    grounded_citation_count: int = Field(ge=0)
    citation_count: int = Field(ge=0)


class LegalRetrievalQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    query: str
    relevant_case_ids: list[str] = Field(min_length=1)


class LegalRetrievedCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    case_id: str
    court: str
    score: float
    relevant: bool
    reason: str


class LegalRetrievalSample(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query_id: str
    query: str
    expected_case_ids: list[str]
    retrieved_cases: list[LegalRetrievedCase]
    precision_at_3: float
    recall_at_3: float
    passed: bool


class LegalEvalRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    created_at: datetime
    status: str
    metrics: list[LegalEvalMetric]
    samples: list[LegalRetrievalSample]


def run_legal_retrieval_evals(gold_path: Path = LEGAL_RETRIEVAL_GOLD_PATH) -> LegalEvalRun:
    corpus, queries = _load_gold(gold_path)
    samples = [_evaluate_query(query, corpus) for query in queries]
    sample_count = len(samples) or 1
    precision_at_3 = sum(sample.precision_at_3 for sample in samples) / sample_count
    recall_at_3 = sum(sample.recall_at_3 for sample in samples) / sample_count
    citation_grounding_rate = _citation_grounding_rate(corpus)
    metrics = [
        LegalEvalMetric(
            name="precision_at_3",
            value=round(precision_at_3, 3),
            threshold=0.6,
            passed=precision_at_3 >= 0.6,
        ),
        LegalEvalMetric(
            name="recall_at_3",
            value=round(recall_at_3, 3),
            threshold=0.8,
            passed=recall_at_3 >= 0.8,
        ),
        LegalEvalMetric(
            name="citation_grounding_rate",
            value=round(citation_grounding_rate, 3),
            threshold=0.95,
            passed=citation_grounding_rate >= 0.95,
        ),
    ]
    return LegalEvalRun(
        id="legal-retrieval-eval-baseline",
        created_at=datetime.now(timezone.utc),
        status="passed" if all(metric.passed for metric in metrics) else "failed",
        metrics=metrics,
        samples=samples,
    )


def retrieve_legal_cases(
    query: str,
    corpus: list[LegalCorpusRecord],
    *,
    top_k: int = 3,
) -> list[LegalRetrievedCase]:
    scored = [_score_record(query, record) for record in corpus]
    return sorted(scored, key=lambda item: (-item.score, item.case_id))[:top_k]


def _load_gold(path: Path) -> tuple[list[LegalCorpusRecord], list[LegalRetrievalQuery]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    corpus = [LegalCorpusRecord.model_validate(item) for item in data["corpus"]]
    queries = [LegalRetrievalQuery.model_validate(item) for item in data["queries"]]
    return corpus, queries


def _evaluate_query(
    query: LegalRetrievalQuery,
    corpus: list[LegalCorpusRecord],
) -> LegalRetrievalSample:
    expected = set(query.relevant_case_ids)
    retrieved = retrieve_legal_cases(query.query, corpus, top_k=3)
    annotated = [
        case.model_copy(update={"relevant": case.case_id in expected})
        for case in retrieved
    ]
    hits = sum(1 for case in annotated if case.relevant)
    precision = hits / 3
    recall = hits / len(expected)
    return LegalRetrievalSample(
        query_id=query.id,
        query=query.query,
        expected_case_ids=query.relevant_case_ids,
        retrieved_cases=annotated,
        precision_at_3=round(precision, 3),
        recall_at_3=round(recall, 3),
        passed=precision >= 0.6 and recall >= 0.8,
    )


def _score_record(query: str, record: LegalCorpusRecord) -> LegalRetrievedCase:
    query_tokens = _tokens(query)
    record_text = " ".join(
        [
            record.case_id,
            record.court,
            record.case_type,
            " ".join(record.legal_basis),
            record.summary,
            " ".join(record.citations),
        ]
    )
    record_tokens = _tokens(record_text)
    overlap = query_tokens & record_tokens
    score = len(overlap) * 8
    if record.case_id.lower() in query.lower():
        score += 25
    for basis in record.legal_basis:
        if basis.lower() in query.lower():
            score += 12
    if "procurement" in query_tokens and "procurement" in record_tokens:
        score += 8
    if "arbitrariness" in query_tokens and "arbitrariness" in record_tokens:
        score += 8
    score = min(float(score), 100.0)
    reason = _reason(record, overlap)
    return LegalRetrievedCase(
        case_id=record.case_id,
        court=record.court,
        score=round(score, 1),
        relevant=False,
        reason=reason,
    )


def _tokens(text: str) -> set[str]:
    return {
        token.lower()
        for token in TOKEN_PATTERN.findall(text)
        if len(token) > 2
    }


def _reason(record: LegalCorpusRecord, overlap: set[str]) -> str:
    terms = ", ".join(sorted(overlap)[:5])
    if terms:
        return f"Matched legal terms: {terms}."
    return f"Low lexical overlap; retained as a distractor from {record.case_type}."


def _citation_grounding_rate(corpus: list[LegalCorpusRecord]) -> float:
    total = sum(record.citation_count for record in corpus)
    if total == 0:
        return 0.0
    grounded = sum(record.grounded_citation_count for record in corpus)
    return grounded / total
