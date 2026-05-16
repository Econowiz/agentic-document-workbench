# PDF parser bake-off

Comparing **pdfplumber 0.11.9**, **PyMuPDF 1.27.2** and **Docling 2.93.0** on the 5 Tier-A TED PDFs catalogued in [`data/samples/INDEX.md`](../data/samples/INDEX.md). Last updated 2026-05-16 (session 9). The eForms XML is the comparison oracle, per the PDF-vs-XML rule established in [`SCHEMA_DRAFT.md`](SCHEMA_DRAFT.md).

## TL;DR

**Pick PyMuPDF as the workhorse**; add a small, explicit post-processing layer for the known noise classes (page-footer regex strip, HTML residue strip, URL re-joining by section anchor). **Keep Docling as a fallback / upgrade path** for cases the workhorse + cleanup cannot solve — primarily scanned PDFs and complex tables, which we expect to appear in Tier-B SIMAP dossiers.

Reasons in short:

- PyMuPDF is **20× lighter** (56 MB vs 1.2 GB total venv), **~20× faster warm** (0.82 s vs ~16 s cumulative on 5 PDFs), and matches pdfplumber on every fidelity dimension.
- pdfplumber is functionally equivalent to PyMuPDF for our notice PDFs but slower and bigger; no reason to prefer it.
- Docling is the **only** parser that handles page-footer noise and URL re-joining out of the box; it can pull SIMAP link targets from PDF link annotations that the other two never see. But that quality comes with ~400 MB of PyTorch, ~120 MB of OpenCV, ~75 MB of one-time HF model downloads, and an order-of-magnitude latency penalty. Justified only when the cheaper path fails.

## How to reproduce

```bash
python3 -m venv .venv-bakeoff
.venv-bakeoff/bin/pip install pdfplumber pymupdf docling
python scripts/fetch_ted_samples.py
.venv-bakeoff/bin/python scripts/run_parser_bakeoff.py
```

The harness writes per-parser text outputs to `/tmp/bakeoff/{parser}/{pub}.txt` and a JSON summary to `/tmp/bakeoff/summary.json`. Source: [`scripts/run_parser_bakeoff.py`](../scripts/run_parser_bakeoff.py).

## Wall-clock per PDF (seconds)

| Pub | Pages | pdfplumber | PyMuPDF | Docling (cold, first PDF) | Docling (warm) |
|---|---:|---:|---:|---:|---:|
| 143577-2026 | 4 | 0.76 | 0.78 | **60.34** (incl. model dl) | 4.67 |
| 143002-2026 | 9 | 0.26 | 0.02 | 5.37 | 4.44 |
| 146139-2026 | 6 | 0.21 | 0.01 | 4.98 | 2.75 |
| 148983-2026 | 5 | 0.11 | 0.01 | 2.01 | 2.23 |
| 142728-2026 | 4 | 0.12 | 0.01 | 2.06 | 1.90 |
| **Σ 5 PDFs** | 28 | **1.46** | **0.82** | **74.76** | **15.99** |

PyMuPDF's first call (`143577-2026`) carries the wheel's one-time import cost (~0.78 s); subsequent pages are essentially free (~10 ms). pdfplumber spreads its overhead across pages (~50 ms per page consistently). Docling's first call also includes one-time download of three RapidOCR weights (`PP-OCRv4_det / cls / rec`, ~40 MB total) plus a 770-element layout-model weight load — about 55 s of that 60.34 s figure is one-time setup. Steady-state warm Docling is ~3 s per PDF averaged.

## Field fidelity vs the eForms XML oracle (5 PDFs)

The "hits / 5" columns count how many of the 5 PDFs yielded the canonical XML value verbatim in the extracted text. Submission deadline is only relevant for the 2 call-for-tender notices; total amount is only relevant for the 3 award notices.

| Metric | pdfplumber | PyMuPDF | Docling |
|---|---:|---:|---:|
| Title score (avg of windowed substring match) | **1.00** | **1.00** | 0.80 |
| Buyer name present | 5/5 | 5/5 | 4/5 |
| Main CPV code present | 5/5 | 5/5 | 5/5 |
| Submission deadline (dd/mm/yyyy) | 2/2 calls | 2/2 calls | 2/2 calls |
| Total amount (CHF, with PDF thousand-space + comma decimal) | 3/3 awards | 3/3 awards | 3/3 awards |
| SIMAP redirect URL present | 1/1 calls | 1/1 calls | 2/1 calls* |
| SIMAP redirect URL re-joined (single line) | 0/1 | 0/1 | **2/2** |
| Lots detected (LOT-XXXX strings) | **7/7** | **7/7** | **7/7** |

*Docling extracts the URL twice: once from rendered text and once from the PDF's underlying link annotation. The text version is broken across visual lines like the other parsers see it; the link-annotation version is the complete `?context=eyJ…` Base64 blob. The other two parsers see the link annotation as `https://www.simap.ch/de\n/redirect?\ncontext=eyJwYWdlIj…` without continuation.

Title-score gap on Docling is the only fidelity regression. Spot-checking: Docling sometimes mid-line splits multilingual titles when its layout model decides the second clause is a separate text block. PyMuPDF and pdfplumber preserve the title as one logical block, intact.

## Noise (summed across 5 PDFs, raw counts)

| Metric | pdfplumber | PyMuPDF | Docling |
|---|---:|---:|---:|
| Page-footer noise (`{pub} Page X/Y`) | 28 | 28 | **0** |
| HTML residue (raw `<strong>` / `<br>` tags) | 8 | 8 | **0** (escapes to `&lt;strong&gt;`) |
| Numbered section headings preserved (`5.1.x`) | 45 | 45 | 46 |

Docling strips the page-footer and escapes HTML in its markdown export — both real wins. The other two faithfully reproduce both as visual artefacts in the extracted text, which is what TED's PDF renderer emits.

## Qualitative findings worth keeping

### Page-break handling (#143577 page 2 → page 3)

The PDF truncates a sentence with `Sanierung +` at the bottom of page 2 and continues with `Erweiterung Schulhaus Büchsmatt` at the top of page 3. Between them, the PDF footer reads `143577-2026 Page 2/4`. How each parser handles this:

- **pdfplumber**: `… Sanierung +\n143577-2026 Page 2/4\nErweiterung Schulhaus …` — footer leaks inline between the two halves of the sentence.
- **PyMuPDF**: identical to pdfplumber, with one extra trailing space on the truncated half.
- **Docling**: `… Sanierung +\nErweiterung Schulhaus …` — footer is suppressed; paragraph joins cleanly across pages.

### SIMAP redirect URL preservation (#143577)

The PDF visual renders the URL across 3 lines:

```
https://www.simap.ch/de
/redirect?
context=eyJwYWdlIjoicHJvamVjdCIs…
```

- **pdfplumber / PyMuPDF**: emit those 3 lines as-is. The Base64 blob is broken into a 2-line URL that no `requests.get()` can follow without a fix-up regex.
- **Docling**: emits both the visually-broken text version AND a markdown link `[…](https://www.simap.ch/de/redirect?context=eyJwYWdlIjoi…)` pulled from the underlying PDF link annotation. The annotation is the canonical URL; Docling is the only parser that surfaces it.

### Character handling

All three parsers handle Swiss diacritics (`ü`, `é`, `à`, non-breaking space) without corruption. No encoding regressions observed.

### Multilingual labels

All three preserve the same German / French / Italian field labels exactly as printed (`Beschaffer` / `Acheteur` / `Committente`). None resolves to a canonical English / eForms-BT key; that's a downstream concern (label-map or XML join), not a parser concern.

### HTML residue

The PDF's source XML contains free-text fields with embedded `<strong>` and `<br>` tags. TED's PDF renderer doesn't strip them, so they leak through every parser. pdfplumber and PyMuPDF emit them raw (`<strong>`); Docling emits them HTML-escaped (`&lt;strong&gt;`) because it's targeting markdown output. Both must be post-processed before downstream use.

### Numeric / monetary parsing

None of the three parsers normalises `9 186 437,85` to a parseable float. That's correct — it's downstream's job. All three preserve the non-breaking space and comma decimal verbatim. The harness's `total_amount_present` check builds the expected PDF-form string with non-breaking space + comma to do the comparison.

## Dependency weight and install friction

| | pdfplumber | PyMuPDF | Docling |
|---|---|---|---|
| Wheel install time | 1.9 s | 1.4 s | **42.7 s** (compiles antlr4 + pylatexenc + downloads PyTorch wheels) |
| One-time runtime downloads | none | none | **~40 MB** RapidOCR weights + layout-model weights on first conversion |
| Direct deps in site-packages | pdfplumber, pdfminer.six, Pillow, cffi, cryptography, pycparser, pypdfium2 | pymupdf | docling + docling-core + docling-parse + docling-ibm-models + docling-slim + accelerate + transformers + tokenizers + huggingface-hub + torch + torchvision + opencv-python + scipy + pandas + numpy + sympy + rapidocr + … (40+ packages) |
| Site-packages footprint | ~55 MB | ~56 MB | **~1.2 GB total venv** |
| Native deps | libxml2 / libfreetype via cffi | self-contained C bundle | PyTorch (`libtorch_cpu.dylib` 380 MB), OpenCV `cv2.so` 120 MB |
| Build-from-source paths | none (pure wheel) | none (pure wheel) | antlr4-python3-runtime + pylatexenc build wheels on install |

For a backend container or Docker image, Docling roughly **doubles the container size** assuming a typical Python 3.12 base. PyMuPDF adds a small, self-contained C blob.

## Failure modes observed

- **None of the three parsers crashed** on any of the 5 PDFs.
- pdfplumber and PyMuPDF have no observable failures other than the documented noise classes.
- Docling emits verbose `INFO` logs by default (`[RapidOCR]`, `Loading weights` progress bars). Has to be silenced for clean batch runs. Also emits an `Warning: You are sending unauthenticated requests to the HF Hub` if no `HF_TOKEN` is set; benign for our access pattern but will hit rate limits at scale.
- Docling's title score regression (0.80 vs 1.00) is the one fidelity loss. Not blocking — title is also available canonically from the eForms XML; we just shouldn't use Docling's title as the primary extraction surface.

## Recommendation

**Workhorse**: **PyMuPDF**, with a small explicit cleanup layer:

1. Strip page footers: regex `\b\d{4,7}-\d{4}\s*Page\s+\d+/\d+` and drop matches.
2. Strip HTML residue: regex `<(strong|br|p|em|span)[^>]*>|</(strong|br|p|em|span)\s*>` → empty string.
3. Re-join URLs broken across visual lines: collapse line-internal newlines inside any line matching `https?://[^\s]+` until a sentence terminator or a heading line is seen.
4. Normalise non-breaking space + decimal comma in monetary strings at the schema layer, not at the parser layer.

That cleanup pipeline gives us PyMuPDF's speed and weight with Docling's cleanliness on the dimensions we observed.

**Fallback / upgrade path**: **Docling**, invoked selectively when:

- The input PDF is scanned (no embedded text layer) — RapidOCR is bundled.
- The input PDF has complex tables we expect Tier-B SIMAP dossiers to contain (BoMs with quantity / unit / price columns). Docling has dedicated table-structure recognition; PyMuPDF does not.
- We need to extract link-annotation targets specifically (e.g. SIMAP redirect URLs that survive Docling's structural reading but defeat the visual text re-joiner).

**Not recommended for production**: pdfplumber. Functionally equivalent to PyMuPDF in our sample but slower per page and pulls more transitive dependencies (`pdfminer.six`, `cryptography`). No reason to prefer it.

## Open questions to decide before Phase 0 schema implementation

- Do we wire Docling in from day one as a fallback strategy, or defer the integration until a real PyMuPDF failure forces it? Leaning defer — the cleanup layer above should suffice for all 5 Tier-A samples; revisit when Tier-B PDFs arrive.
- Should the cleanup layer live in the parser adapter or in a schema-level validator? Lean parser adapter (cleanup is parser-output-specific), with a contract that the schema layer assumes clean input.
- For multilingual label resolution, do we rely on label maps over PDF text, or always cross-reference the XML? Already decided in `SCHEMA_DRAFT.md`: extract from PDF, validate against XML — that decision also subsumes the label-map question (XML is authoritative).
