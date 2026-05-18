from app.domains.procurement.fixtures import build_ted_143002_notice_payload
from app.domains.procurement.schemas import ProcurementNotice
from app.domains.procurement.supplier_matching import (
    load_supplier_catalogue,
    match_suppliers_for_lot,
)


def test_supplier_matcher_prefers_htls_installation_for_conductor_lots() -> None:
    notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())
    matches = match_suppliers_for_lot(notice.lots[0], catalogue=load_supplier_catalogue())

    assert matches[0].catalogue_ref == "GRID-HTLS-001"
    assert matches[0].supplier_name == "Alpine Grid Services AG"
    assert matches[0].score >= 80
    assert "CPV 45232210" in matches[0].matched_signals


def test_supplier_matcher_prefers_isolator_package_for_replacement_lot() -> None:
    notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())
    matches = match_suppliers_for_lot(notice.lots[2], catalogue=load_supplier_catalogue())

    assert matches[0].catalogue_ref == "GRID-ISO-002"
    assert matches[0].supplier_name == "Helvetic Insulator Works"
    assert matches[0].score >= 80


def test_supplier_matches_are_attached_to_procurement_fixture_display() -> None:
    notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())
    matches_by_lot = {
        review.lot_id: review.supplier_matches[0].catalogue_ref
        for review in notice.display.lot_reviews
    }

    assert matches_by_lot == {
        "LOT-0001": "GRID-HTLS-001",
        "LOT-0002": "GRID-HTLS-001",
        "LOT-0003": "GRID-ISO-002",
    }
