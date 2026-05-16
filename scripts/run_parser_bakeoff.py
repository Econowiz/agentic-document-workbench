#!/usr/bin/env python3
"""Parser bake-off harness: pdfplumber vs PyMuPDF vs Docling.

For each of the 5 Tier-A TED PDFs, runs all three parsers, captures their
text output, and computes a fixed set of metrics against the eForms XML
canonical values:

  - text fidelity (does the canonical title / buyer / CPV / lot IDs survive)
  - URL rejoining (does the SIMAP redirect URL come through intact?)
  - HTML residue (do <strong> / <br> tags leak into the text?)
  - page-footer noise (does "Page X/Y …" appear inline between blocks?)
  - section heading preservation (e.g. "5.1.10")
  - per-PDF wall-clock time
  - per-parser cumulative time + cumulative output bytes

Writes outputs to /tmp/bakeoff/{parser}/{pub}.txt for spot-checking and
prints a final table to stdout. Designed to run after `pip install
pdfplumber pymupdf docling` in a venv.
"""

from __future__ import annotations

import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
TED = REPO / "data" / "samples" / "ted"
OUT = Path("/tmp/bakeoff")

PUBS = [
    "143577-2026",  # DEU works call
    "143002-2026",  # FRA works call, 3 lots
    "146139-2026",  # ITA works award
    "148983-2026",  # FRA services award
    "142728-2026",  # FRA supplies award
]

# ---- ground-truth extraction from eForms XML --------------------------------

def xml_truth(pub: str) -> dict:
    tree = ET.parse(TED / f"{pub}.xml")
    root = tree.getroot()
    # local-name everywhere
    def find_all(tag):
        return [e for e in root.iter() if e.tag.split('}', 1)[-1] == tag]
    def first_text(tag):
        for e in find_all(tag):
            if e.text and e.text.strip():
                return e.text.strip()
        return ""

    # Notice-level title (first Name under ProcurementProject — pick top-most occurrence)
    title = ""
    for e in find_all("Name"):
        # parent path heuristic: skip Org names by checking we're not under Organization
        parents = []
        cur = e
        parent_map = {c: p for p in root.iter() for c in p}
        while cur is not None:
            cur = parent_map.get(cur)
            if cur is not None:
                parents.append(cur.tag.split('}', 1)[-1])
        if "ProcurementProject" in parents and "ProcurementProjectLot" not in parents:
            if e.text and e.text.strip():
                title = e.text.strip()
                break

    # First buyer-name = Org-0001 PartyName under efext:Organizations
    buyer = ""
    for org in find_all("Organization"):
        # local: efac:Organization
        for ident in org.iter():
            t = ident.tag.split('}', 1)[-1]
            if t == "ID" and ident.text == "ORG-0001":
                for nm in org.iter():
                    if nm.tag.split('}', 1)[-1] == "Name" and nm.text:
                        buyer = nm.text.strip()
                        break
                break
        if buyer:
            break

    # Main CPV at notice level
    main_cpv = ""
    for cpv in find_all("ItemClassificationCode"):
        if cpv.attrib.get("listName") == "cpv" and cpv.text:
            main_cpv = cpv.text.strip()
            break

    # Lot IDs (cbc:ID with schemeName=Lot)
    lot_ids = []
    for e in find_all("ID"):
        if e.attrib.get("schemeName") == "Lot" and e.text:
            if e.text not in lot_ids:
                lot_ids.append(e.text)

    # Submission deadline (call only)
    deadline = ""
    for e in find_all("EndDate"):
        # only inside TenderSubmissionDeadlinePeriod
        parent_map = {c: p for p in root.iter() for c in p}
        cur = e
        good = False
        for _ in range(5):
            cur = parent_map.get(cur)
            if cur is None:
                break
            if cur.tag.split('}', 1)[-1] == "TenderSubmissionDeadlinePeriod":
                good = True
                break
        if good and e.text:
            deadline = e.text.strip()
            break

    # Total amount awarded (award only)
    total_amount = ""
    for e in find_all("TotalAmount"):
        if e.text:
            total_amount = e.text.strip()
            curr = e.attrib.get("currencyID", "")
            if curr:
                total_amount = f"{total_amount} {curr}"
            break

    # SIMAP redirect URL (call-only; might appear in lot or notice-level)
    simap_url = ""
    for uri in find_all("URI"):
        if uri.text and "simap.ch" in uri.text and "redirect" in uri.text:
            simap_url = uri.text.strip()
            break

    return {
        "title": title,
        "buyer": buyer,
        "main_cpv": main_cpv,
        "lot_ids": lot_ids,
        "deadline": deadline,
        "total_amount": total_amount,
        "simap_url": simap_url,
    }

# ---- per-parser extractors --------------------------------------------------

def extract_pdfplumber(path: Path) -> str:
    import pdfplumber
    parts = []
    with pdfplumber.open(path) as pdf:
        for p in pdf.pages:
            parts.append(p.extract_text() or "")
    return "\n".join(parts)

def extract_pymupdf(path: Path) -> str:
    import pymupdf
    parts = []
    doc = pymupdf.open(path)
    for p in doc:
        parts.append(p.get_text("text"))
    doc.close()
    return "\n".join(parts)

_DOCLING_CONVERTER = None
def extract_docling(path: Path) -> str:
    global _DOCLING_CONVERTER
    if _DOCLING_CONVERTER is None:
        from docling.document_converter import DocumentConverter
        _DOCLING_CONVERTER = DocumentConverter()
    res = _DOCLING_CONVERTER.convert(str(path))
    return res.document.export_to_markdown()

PARSERS = {
    "pdfplumber": extract_pdfplumber,
    "pymupdf": extract_pymupdf,
    "docling": extract_docling,
}

# ---- metrics ----------------------------------------------------------------

PAGE_FOOTER_RE = re.compile(r"\b\d{4,7}-\d{4}\b\s*Page\s+\d+/\d+", re.IGNORECASE)
HTML_TAG_RE = re.compile(r"<\s*(strong|br|p|em|span)\b[^>]*>|</\s*(strong|br|p|em|span)\s*>", re.IGNORECASE)
SECTION_HEADING_RE = re.compile(r"\b5\.1\.\d{1,2}\.\s")
SIMAP_BASE_RE = re.compile(r"simap\.ch/[a-z]{2}/redirect", re.IGNORECASE)

def metrics(text: str, truth: dict) -> dict:
    # Fold whitespace for substring checks
    flat = re.sub(r"\s+", " ", text)
    # Title fidelity: chunks of >=20 chars from canonical title found verbatim
    title = truth["title"]
    title_hits = 0
    if title:
        # split title into 30-char windows; count those present in flat
        windows = [title[i:i+30] for i in range(0, max(1, len(title) - 30 + 1), 15)]
        title_hits = sum(1 for w in windows if w and w in flat)
        title_score = title_hits / max(1, len(windows))
    else:
        title_score = None

    buyer_present = bool(truth["buyer"] and truth["buyer"] in flat)
    cpv_present = bool(truth["main_cpv"] and truth["main_cpv"] in flat)
    lots_present = sum(1 for lid in truth["lot_ids"] if lid in flat)
    deadline_present = False
    if truth["deadline"]:
        # XML format: "2026-04-24+02:00" → PDF likely "24/04/2026"
        parts = truth["deadline"].split("+")[0].split("T")[0].split("-")
        if len(parts) == 3:
            dmy = f"{parts[2]}/{parts[1]}/{parts[0]}"
            deadline_present = dmy in flat
    total_amount_present = False
    if truth["total_amount"]:
        amt = truth["total_amount"].split()[0]
        # PDFs use "9 186 437,85" not "9186437.85"
        try:
            num = float(amt)
            # Build the PDF-style with non-breaking space + comma
            int_part = int(num)
            dec = round((num - int_part) * 100)
            grouped = f"{int_part:,}".replace(",", " ")
            pdf_form = f"{grouped},{dec:02d}"
            # Also try plain space
            grouped_alt = f"{int_part:,}".replace(",", " ")
            pdf_alt = f"{grouped_alt},{dec:02d}"
            total_amount_present = (pdf_form in flat) or (pdf_alt in flat)
        except ValueError:
            total_amount_present = amt in flat

    # URL rejoining: find any line containing simap.ch redirect and check if context= ends on the same line
    url_rejoined = False
    url_present = False
    if SIMAP_BASE_RE.search(text):
        url_present = True
        # The Base64 blob ends with "..." or similar; check whether a single physical line contains "?context=" plus a long alphanumeric blob
        for line in text.splitlines():
            if "simap.ch" in line and "redirect" in line and "context=" in line:
                ctx_idx = line.find("context=")
                tail = line[ctx_idx + 8:]
                if len(tail) >= 40 and re.match(r"[A-Za-z0-9_=\-/+]+", tail[:40]):
                    url_rejoined = True
                    break

    page_footer_noise = len(PAGE_FOOTER_RE.findall(text))
    html_residue = len(HTML_TAG_RE.findall(text))
    section_headings = len(set(SECTION_HEADING_RE.findall(text)))

    return {
        "len": len(text),
        "title_score": title_score,
        "buyer_present": buyer_present,
        "cpv_present": cpv_present,
        "lots_found": lots_present,
        "lots_expected": len(truth["lot_ids"]),
        "deadline_present": deadline_present,
        "total_amount_present": total_amount_present,
        "simap_url_present": url_present,
        "simap_url_rejoined": url_rejoined,
        "page_footer_noise": page_footer_noise,
        "html_residue": html_residue,
        "section_headings": section_headings,
    }

# ---- driver ----------------------------------------------------------------

def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    truth = {pub: xml_truth(pub) for pub in PUBS}

    results: dict[str, dict[str, dict]] = {p: {} for p in PARSERS}
    cum_time: dict[str, float] = {p: 0.0 for p in PARSERS}
    cum_bytes: dict[str, int] = {p: 0 for p in PARSERS}
    fails: dict[str, list[str]] = {p: [] for p in PARSERS}

    for parser_name, extractor in PARSERS.items():
        (OUT / parser_name).mkdir(exist_ok=True)
        for pub in PUBS:
            path = TED / f"{pub}.pdf"
            print(f"[{parser_name:11s}] {pub} ...", flush=True, end=" ")
            t0 = time.perf_counter()
            try:
                text = extractor(path)
                dt = time.perf_counter() - t0
                (OUT / parser_name / f"{pub}.txt").write_text(text, encoding="utf-8")
                m = metrics(text, truth[pub])
                m["seconds"] = round(dt, 3)
                results[parser_name][pub] = m
                cum_time[parser_name] += dt
                cum_bytes[parser_name] += len(text.encode("utf-8"))
                print(f"{dt:.2f}s  {len(text):,} chars")
            except Exception as e:
                dt = time.perf_counter() - t0
                fails[parser_name].append(f"{pub}: {e!r}")
                print(f"FAIL after {dt:.2f}s  {e!r}")

    summary = {
        "truth": truth,
        "results": results,
        "cum_time_s": {k: round(v, 2) for k, v in cum_time.items()},
        "cum_bytes": cum_bytes,
        "failures": fails,
    }
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False))

    print("\n=== Per-PDF wall clock (seconds) ===")
    print(f"{'pub':14s}  " + "  ".join(f"{p:>11s}" for p in PARSERS))
    for pub in PUBS:
        row = [f"{results[p].get(pub, {}).get('seconds', '—'):>11}" for p in PARSERS]
        print(f"{pub:14s}  " + "  ".join(row))
    print(f"{'CUM':14s}  " + "  ".join(f"{cum_time[p]:>11.2f}" for p in PARSERS))

    print("\n=== Field-fidelity per parser (PDFs hit / 5) ===")
    keys = ["buyer_present", "cpv_present", "deadline_present", "total_amount_present", "simap_url_present", "simap_url_rejoined"]
    print(f"{'metric':24s}  " + "  ".join(f"{p:>11s}" for p in PARSERS))
    for k in keys:
        row = []
        for p in PARSERS:
            hits = sum(1 for pub in PUBS if results[p].get(pub, {}).get(k))
            row.append(f"{hits:>11d}")
        print(f"{k:24s}  " + "  ".join(row))
    # title score: average
    print(f"{'title_score (avg)':24s}  " + "  ".join(
        f"{sum(results[p].get(pub, {}).get('title_score') or 0 for pub in PUBS) / len(PUBS):>11.2f}"
        for p in PARSERS
    ))
    # lots found total
    print(f"{'lots_found_total':24s}  " + "  ".join(
        f"{sum(results[p].get(pub, {}).get('lots_found', 0) for pub in PUBS):>11d}"
        for p in PARSERS
    ))
    lots_expected_total = sum(len(truth[pub]["lot_ids"]) for pub in PUBS)
    print(f"{'lots_expected_total':24s}  " + "  ".join(f"{lots_expected_total:>11d}" for _ in PARSERS))

    print("\n=== Noise (raw counts summed across 5 PDFs) ===")
    for k in ["page_footer_noise", "html_residue", "section_headings"]:
        print(f"{k:24s}  " + "  ".join(
            f"{sum(results[p].get(pub, {}).get(k, 0) for pub in PUBS):>11d}"
            for p in PARSERS
        ))
    print("\n=== Output bytes / PDF (avg) ===")
    print(f"{'avg bytes':24s}  " + "  ".join(f"{cum_bytes[p] // max(1, len(results[p])):>11d}" for p in PARSERS))

    if any(fails.values()):
        print("\n=== Failures ===")
        for p, lst in fails.items():
            for line in lst:
                print(f"  {p}: {line}")

    return 0

if __name__ == "__main__":
    raise SystemExit(main())
