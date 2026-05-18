from datetime import date, datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


PROCUREMENT_NOTICE_SCHEMA = "procurement.notice.v1"


class WorkflowState(StrEnum):
    COMPLETE = "complete"
    ACTIVE = "active"
    PENDING = "pending"
    BLOCKED = "blocked"


class NoticeHeader(BaseModel):
    model_config = ConfigDict(extra="forbid")

    publication_number: str
    notice_uuid: UUID
    project_uuid: UUID
    notice_type: str
    notice_subtype: int
    version_id: str
    dispatch_datetime: datetime
    notice_language: str
    regulatory_basis: str
    eforms_sdk_version: str


class Publication(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ojs_publication_id: str
    ojs_gazette_id: str
    publication_date: date


class Buyer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    organization_ref: str
    name: str
    email: str
    website: HttpUrl
    city: str
    country: str
    is_utility: bool


class ProcurementProject(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: dict[str, str]
    contract_nature: str
    procedure_type: str
    main_cpv: str


class Lot(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: dict[str, str]
    main_cpv: str
    submission_deadline_date: date
    submission_deadline_time: str
    document_access_restricted: bool
    document_access_url: HttpUrl
    awarding_criteria_fallback_note: dict[str, str]


class EvidenceSnippet(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    page: int | None
    text: str = Field(min_length=1)


class ValidationMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_name: str
    schema_valid: bool
    provider: str
    parser: str
    source_available: bool
    pdf_page_count: int | None


class SupplierMatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    catalogue_ref: str
    supplier_name: str
    product_label: str
    score: int = Field(ge=0, le=100)
    matched_signals: list[str] = Field(min_length=1)
    reason: str


class LotDisplay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lot_id: str
    review_state: str
    evidence_count: int = Field(ge=0)
    document_access_label: str
    supplier_matches: list[SupplierMatch] = Field(default_factory=list)


class ProcurementDisplay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    estimated_value: str
    deadline_label: str
    deadline_urgency: str
    category_label: str
    match_score: int = Field(ge=0, le=100)
    recommended_action: str
    review_status: str
    review_reasons: list[str] = Field(min_length=1)
    queue_note: str
    lot_reviews: list[LotDisplay]


class ProcurementNotice(BaseModel):
    model_config = ConfigDict(extra="forbid")

    header: NoticeHeader
    publication: Publication
    buyer: Buyer
    project: ProcurementProject
    lots: list[Lot] = Field(min_length=1)
    evidence: list[EvidenceSnippet]
    validation: ValidationMetadata
    display: ProcurementDisplay | None = None
