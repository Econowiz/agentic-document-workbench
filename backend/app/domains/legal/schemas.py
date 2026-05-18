from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.schemas import EvidenceSnippet, ValidationMetadata


LEGAL_DECISION_SCHEMA = "legal.decision.v1"


class LegalParty(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: str
    name: str


class LegalCitation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    citation: str
    kind: str
    grounded: bool
    evidence_id: str


class RelatedPrecedent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    case_id: str
    court: str
    decision_date: date
    relevance_score: float = Field(ge=0, le=1)
    reason: str
    citation: str


class ResearchPacket(BaseModel):
    model_config = ConfigDict(extra="forbid")

    packet_id: str
    title: str
    key_questions: list[str] = Field(min_length=1)
    grounded_summary: str = Field(min_length=1)
    citation_check_status: str
    recommended_next_step: str


class LegalDisplay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    regeste: str = Field(min_length=1)
    formatted_citation: str
    citation_confidence: str
    recommended_action: str
    research_status: str


class LegalDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_name: str
    case_id: str
    court: str
    chamber: str
    decision_date: date
    language: str
    parties: list[LegalParty] = Field(min_length=1)
    legal_basis: list[str] = Field(min_length=1)
    citations: list[LegalCitation]
    outcome: str
    case_type: str
    summary: str = Field(min_length=1)
    related_precedents: list[RelatedPrecedent]
    research_packet: ResearchPacket
    evidence: list[EvidenceSnippet]
    validation: ValidationMetadata
    display: LegalDisplay | None = None
