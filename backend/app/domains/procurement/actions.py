from datetime import datetime
from hashlib import sha256
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.schemas import ProcurementNotice


ACTION_PAYLOAD_SCHEMA = "procurement.action_payload.v1"
MOCK_ERP_ADAPTER = "mock_erp"


class ActionLot(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: str
    main_cpv: str
    submission_deadline_date: str
    submission_deadline_time: str
    document_access_url: str


class SecurityScanResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str = Field(pattern="^(passed|blocked)$")
    findings: list[str]
    scanned_at: datetime


class ToolAuthorizationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str = Field(pattern="^(passed|blocked)$")
    adapter: str
    checked_at: datetime
    reason: str


class ActionApproval(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approved_by: str
    approved_at: datetime


class ActionExecution(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str = Field(pattern="^(succeeded)$")
    adapter: str
    external_id: str
    executed_at: datetime
    idempotent_replay: bool


class ProcurementActionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_name: str = ACTION_PAYLOAD_SCHEMA
    status: str = Field(pattern="^(prepared|approved|executed)$")
    prepared_by: str
    prepared_at: datetime
    idempotency_key: str
    adapter: str = MOCK_ERP_ADAPTER
    buyer: str
    publication_number: str
    title: str
    lots: list[ActionLot]
    cpv_codes: list[str]
    evidence_ids: list[str]
    source_path: str
    security_scan: SecurityScanResult
    approval: ActionApproval | None = None
    tool_authorization: ToolAuthorizationResult | None = None
    execution: ActionExecution | None = None


def build_action_payload_data(
    notice: ProcurementNotice,
    *,
    source_path: str,
    evidence_ids: list[str],
) -> dict[str, Any]:
    title = notice.project.title.get(notice.header.notice_language) or next(
        iter(notice.project.title.values())
    )
    cpv_codes = sorted({notice.project.main_cpv, *(lot.main_cpv for lot in notice.lots)})
    return {
        "buyer": notice.buyer.name,
        "publication_number": notice.header.publication_number,
        "title": title,
        "lots": [
            {
                "id": lot.id,
                "title": lot.title.get(notice.header.notice_language) or next(iter(lot.title.values())),
                "main_cpv": lot.main_cpv,
                "submission_deadline_date": lot.submission_deadline_date.isoformat(),
                "submission_deadline_time": lot.submission_deadline_time,
                "document_access_url": str(lot.document_access_url),
            }
            for lot in notice.lots
        ],
        "cpv_codes": cpv_codes,
        "evidence_ids": evidence_ids,
        "source_path": source_path,
    }


def compute_idempotency_key(run_id: str, prepared_payload_without_key: dict[str, Any]) -> str:
    import json

    stable_payload = json.dumps(
        prepared_payload_without_key,
        sort_keys=True,
        separators=(",", ":"),
        default=str,
    )
    return sha256(f"{run_id}{stable_payload}".encode("utf-8")).hexdigest()


def validate_action_payload(payload: dict[str, Any]) -> ProcurementActionPayload:
    return ProcurementActionPayload.model_validate(payload)
