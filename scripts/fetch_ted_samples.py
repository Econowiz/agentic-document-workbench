#!/usr/bin/env python3
"""Reproduce the Tier-A TED sample set from `data/samples/INDEX.md`.

Reads the Tier-A table, downloads `{lang}/notice/{pub}/pdf` and
`/en/notice/{pub}/xml` for each row, and writes them to
`data/samples/ted/{pub}.{pdf,xml}`.

TED rate-limits frequent unauthenticated requests with HTTP 429. The script
applies a polite delay between requests and exponential backoff on 429.

Run from repo root:

    python scripts/fetch_ted_samples.py
"""

from __future__ import annotations

import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_MD = REPO_ROOT / "data" / "samples" / "INDEX.md"
OUT_DIR = REPO_ROOT / "data" / "samples" / "ted"

LANG_MAP = {"DEU": "de", "FRA": "fr", "ITA": "it", "ENG": "en"}
USER_AGENT = "agentic-document-workbench/fetch_ted_samples (Phase -1 reproducibility)"
POLITE_DELAY_S = 1.5
MAX_RETRIES = 4

TIER_A_HEADER_RE = re.compile(r"^##\s+Tier\s+A", re.IGNORECASE)
TIER_B_HEADER_RE = re.compile(r"^##\s+Tier\s+B", re.IGNORECASE)


def parse_tier_a_rows(md_text: str) -> list[dict]:
    """Extract Tier-A rows from the markdown index.

    Expects the Tier-A section to contain a pipe table whose first column is the
    TED publication number and whose header includes 'Lang'. Skips placeholder
    rows.
    """
    in_tier_a = False
    rows: list[dict] = []
    headers: list[str] = []

    for line in md_text.splitlines():
        if TIER_A_HEADER_RE.match(line):
            in_tier_a = True
            continue
        if TIER_B_HEADER_RE.match(line):
            in_tier_a = False
            continue
        if not in_tier_a or not line.strip().startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not headers:
            if "TED publication number" in cells[0] or "publication" in cells[0].lower():
                headers = cells
            continue
        # Skip separator row like |---|---|...
        if all(set(c) <= {"-", ":", " "} for c in cells):
            continue
        if cells[0].startswith("_") or not cells[0]:
            continue
        row = dict(zip(headers, cells))
        rows.append(row)
    return rows


def fetch(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  skip (exists): {dest.name}")
        return
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    delay = POLITE_DELAY_S
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
            print(f"  ok    {dest.name} ({len(data)} bytes)")
            return
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < MAX_RETRIES:
                backoff = delay * (2 ** (attempt - 1))
                print(f"  429   {dest.name}: retrying in {backoff:.1f}s ({attempt}/{MAX_RETRIES})")
                time.sleep(backoff)
                continue
            print(f"  FAIL  {dest.name}: HTTP {e.code}")
            return
        except Exception as e:  # noqa: BLE001
            print(f"  FAIL  {dest.name}: {e!r}")
            return


def main() -> int:
    if not INDEX_MD.exists():
        print(f"Missing index: {INDEX_MD}", file=sys.stderr)
        return 1
    rows = parse_tier_a_rows(INDEX_MD.read_text(encoding="utf-8"))
    if not rows:
        print("No Tier-A rows found in INDEX.md (or only placeholders).", file=sys.stderr)
        return 1

    print(f"Tier-A rows to fetch: {len(rows)}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for row in rows:
        pub = row.get("TED publication number") or row.get("publication number") or ""
        # Strip any markdown link wrapping, e.g. `[141469-2026](url)`
        pub_match = re.search(r"(\d{4,7}-\d{4})", pub)
        if not pub_match:
            print(f"  skip (no pub#): {row!r}")
            continue
        pub = pub_match.group(1)
        lang_code = (row.get("Lang") or "").strip().upper()
        lang = LANG_MAP.get(lang_code, "en")
        pdf_url = f"https://ted.europa.eu/{lang}/notice/{pub}/pdf"
        xml_url = f"https://ted.europa.eu/en/notice/{pub}/xml"

        print(f"\n{pub} (lang={lang})")
        fetch(pdf_url, OUT_DIR / f"{pub}.pdf")
        time.sleep(POLITE_DELAY_S)
        fetch(xml_url, OUT_DIR / f"{pub}.xml")
        time.sleep(POLITE_DELAY_S)

    print(f"\nDone. Files in {OUT_DIR.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
