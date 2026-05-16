from pathlib import Path

import pytest

from app.domains.procurement.fixtures import SIMAP_REDIRECT_URL, build_ted_143002_notice_payload
from app.domains.procurement.parser import (
    TED_143002_PDF,
    clean_ted_pdf_text,
    load_pymupdf,
    parse_ted_143002_pdf,
)
from app.domains.procurement.schemas import ProcurementNotice


def test_cleanup_removes_footer_tags_and_rejoins_simap_url() -> None:
    fixture = Path(__file__).parent / "fixtures" / "ted_143002_raw_excerpt.txt"
    cleaned = clean_ted_pdf_text(fixture.read_text(encoding="utf-8"))

    assert "Page 3/9" not in cleaned
    assert "<strong>" not in cleaned
    assert "<br>" not in cleaned
    assert "redirect?context=" in cleaned
    assert "LOT-0001" in cleaned
    assert "LOT-0002" in cleaned
    assert "LOT-0003" in cleaned


def test_procurement_notice_fixture_validates_against_schema() -> None:
    notice = ProcurementNotice.model_validate(build_ted_143002_notice_payload())

    assert notice.header.publication_number == "143002-2026"
    assert notice.validation.schema_valid is True
    assert str(notice.lots[0].document_access_url) == SIMAP_REDIRECT_URL


@pytest.mark.skipif(
    not TED_143002_PDF.exists() or load_pymupdf() is None,
    reason="TED sample PDF and PyMuPDF are optional local integration inputs",
)
def test_local_ted_pdf_parser_extracts_multi_lot_notice() -> None:
    parsed = parse_ted_143002_pdf()

    assert parsed.source_available is True
    assert parsed.page_count == 9
    assert "Swissgrid AG - Engineering & Construction" in parsed.cleaned_text
    assert "LOT-0001" in parsed.cleaned_text
    assert "LOT-0002" in parsed.cleaned_text
    assert "LOT-0003" in parsed.cleaned_text
    assert "https://www.simap.ch/fr/redirect?context=" in parsed.cleaned_text
