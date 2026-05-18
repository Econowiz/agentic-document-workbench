import json
from pathlib import Path
import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.domains.procurement.parser import REPO_ROOT
from app.domains.procurement.schemas import Lot, SupplierMatch


CATALOGUE_PATH = REPO_ROOT / "data" / "gold" / "supplier_catalogue.json"
DEFAULT_TOP_N = 3
TOKEN_PATTERN = re.compile(r"[a-z0-9]+", re.IGNORECASE)


class SupplierCatalogueEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    catalogue_ref: str
    supplier_name: str
    product_label: str
    cpv_codes: list[str] = Field(min_length=1)
    categories: list[str] = Field(min_length=1)
    keywords: list[str] = Field(min_length=1)


def load_supplier_catalogue(path: Path = CATALOGUE_PATH) -> list[SupplierCatalogueEntry]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return [SupplierCatalogueEntry.model_validate(item) for item in data["entries"]]


def match_suppliers_for_lot(
    lot: Lot,
    *,
    catalogue: list[SupplierCatalogueEntry] | None = None,
    top_n: int = DEFAULT_TOP_N,
) -> list[SupplierMatch]:
    entries = catalogue if catalogue is not None else load_supplier_catalogue()
    scored = [_score_entry(lot, entry) for entry in entries]
    matches = [match for match in scored if match.score > 0]
    return sorted(matches, key=lambda item: (-item.score, item.catalogue_ref))[:top_n]


def match_suppliers_for_notice_lots(lots: list[Lot]) -> dict[str, list[SupplierMatch]]:
    catalogue = load_supplier_catalogue()
    return {
        lot.id: match_suppliers_for_lot(lot, catalogue=catalogue)
        for lot in lots
    }


def _score_entry(lot: Lot, entry: SupplierCatalogueEntry) -> SupplierMatch:
    lot_text = _lot_text(lot)
    lot_tokens = set(TOKEN_PATTERN.findall(lot_text.lower()))
    keyword_hits = [keyword for keyword in entry.keywords if _keyword_matches(keyword, lot_text, lot_tokens)]
    matched_signals: list[str] = []
    score = 0

    if lot.main_cpv in entry.cpv_codes:
        score += 55
        matched_signals.append(f"CPV {lot.main_cpv}")

    if keyword_hits:
        keyword_score = min(35, 7 * len(set(keyword_hits)))
        score += keyword_score
        matched_signals.append(f"{len(set(keyword_hits))} title keywords")

    if _category_overlaps(entry, lot_text):
        score += 10
        matched_signals.append("category fit")

    score = min(score, 100)
    reason = _reason(entry, lot, keyword_hits, matched_signals)
    return SupplierMatch(
        catalogue_ref=entry.catalogue_ref,
        supplier_name=entry.supplier_name,
        product_label=entry.product_label,
        score=score,
        matched_signals=matched_signals or ["no strong match"],
        reason=reason,
    )


def _lot_text(lot: Lot) -> str:
    title_values = " ".join(lot.title.values())
    return f"{lot.id} {title_values} {lot.main_cpv}".lower()


def _keyword_matches(keyword: str, lot_text: str, lot_tokens: set[str]) -> bool:
    normalized = keyword.lower()
    if " " in normalized:
        return normalized in lot_text
    return normalized in lot_tokens


def _category_overlaps(entry: SupplierCatalogueEntry, lot_text: str) -> bool:
    category_tokens = {
        token
        for category in entry.categories
        for token in TOKEN_PATTERN.findall(category.lower())
        if len(token) > 3
    }
    lot_tokens = set(TOKEN_PATTERN.findall(lot_text.lower()))
    return bool(category_tokens & lot_tokens)


def _reason(
    entry: SupplierCatalogueEntry,
    lot: Lot,
    keyword_hits: list[str],
    matched_signals: list[str],
) -> str:
    if not matched_signals:
        return f"{entry.product_label} is retained only as a low-confidence catalogue comparison."
    keywords = ", ".join(sorted(set(keyword_hits))[:4])
    keyword_clause = f" and title terms {keywords}" if keywords else ""
    return (
        f"{entry.product_label} matches {lot.id} through "
        f"{', '.join(matched_signals)}{keyword_clause}."
    )


def attach_supplier_matches_to_display(notice_payload: dict[str, Any]) -> dict[str, Any]:
    lots = [Lot.model_validate(item) for item in notice_payload["lots"]]
    matches_by_lot = match_suppliers_for_notice_lots(lots)
    display = notice_payload.get("display")
    if not isinstance(display, dict):
        return notice_payload
    for review in display.get("lot_reviews", []):
        lot_matches = matches_by_lot.get(review["lot_id"], [])
        review["supplier_matches"] = [match.model_dump(mode="json") for match in lot_matches]
    return notice_payload
