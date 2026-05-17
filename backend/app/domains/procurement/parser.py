from dataclasses import dataclass
import importlib
import importlib.util
from pathlib import Path
import re
from types import ModuleType


REPO_ROOT = Path(__file__).resolve().parents[4]
TED_143002_PDF = REPO_ROOT / "data" / "samples" / "ted" / "143002-2026.pdf"

HTML_TAG_RE = re.compile(r"</?\s*(strong|br|p|em|span)\b[^>]*>", re.IGNORECASE)
TED_FOOTER_RE = re.compile(
    r"\b\d{4,7}-\d{4}\s+Page\s+\d+/\d+\b(?:\s+See the notice on TED website)?",
    re.IGNORECASE,
)
WHITESPACE_RE = re.compile(r"\s+")


@dataclass(frozen=True)
class ParsedProcurementDocument:
    source_path: Path
    source_available: bool
    page_count: int | None
    raw_text: str
    cleaned_text: str


def clean_ted_pdf_text(raw_text: str) -> str:
    text = HTML_TAG_RE.sub(" ", raw_text)
    text = WHITESPACE_RE.sub(" ", text).strip()
    text = TED_FOOTER_RE.sub(" ", text)
    text = re.sub(r"redirect\?\s+context=", "redirect?context=", text)
    text = WHITESPACE_RE.sub(" ", text).strip()
    return text


def load_pymupdf() -> ModuleType | None:
    for module_name in ("pymupdf", "fitz"):
        if importlib.util.find_spec(module_name):
            return importlib.import_module(module_name)
    return None


def parse_ted_pdf(path: Path = TED_143002_PDF) -> ParsedProcurementDocument:
    if not path.exists():
        return ParsedProcurementDocument(
            source_path=path,
            source_available=False,
            page_count=None,
            raw_text="",
            cleaned_text="",
        )

    pymupdf = load_pymupdf()
    if pymupdf is None:
        return ParsedProcurementDocument(
            source_path=path,
            source_available=False,
            page_count=None,
            raw_text="",
            cleaned_text="",
        )

    document = pymupdf.open(path)
    try:
        raw_text = "\n".join(page.get_text("text") for page in document)
        page_count = document.page_count
    finally:
        document.close()

    return ParsedProcurementDocument(
        source_path=path,
        source_available=True,
        page_count=page_count,
        raw_text=raw_text,
        cleaned_text=clean_ted_pdf_text(raw_text),
    )


def parse_ted_143002_pdf(path: Path = TED_143002_PDF) -> ParsedProcurementDocument:
    return parse_ted_pdf(path)
