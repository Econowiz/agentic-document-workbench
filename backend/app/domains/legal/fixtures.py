from copy import deepcopy


LEGAL_BGER_4A_123_2025_DECISION: dict[str, object] = {
    "schema_name": "legal.decision.v1",
    "case_id": "BGer 4A_123/2025",
    "court": "Swiss Federal Supreme Court",
    "chamber": "I. civil law division",
    "decision_date": "2025-11-12",
    "language": "DEU",
    "parties": [
        {"role": "Beschwerdefuehrerin", "name": "Alpine Bau AG"},
        {"role": "Beschwerdegegnerin", "name": "Kantonale Vergabestelle Bern"},
    ],
    "legal_basis": [
        "Art. 9 BV",
        "Art. 29 Abs. 2 BV",
        "Art. 53 IVoeB",
    ],
    "citations": [
        {
            "id": "cit-bge-141-iii-28",
            "citation": "BGE 141 III 28 E. 3.2.4",
            "kind": "precedent",
            "grounded": True,
            "evidence_id": "ev-citation-standard",
        },
        {
            "id": "cit-bge-143-iii-65",
            "citation": "BGE 143 III 65 E. 5.2",
            "kind": "precedent",
            "grounded": True,
            "evidence_id": "ev-citation-standard",
        },
        {
            "id": "cit-ivoeb-53",
            "citation": "Art. 53 IVoeB",
            "kind": "statute",
            "grounded": True,
            "evidence_id": "ev-legal-basis",
        },
    ],
    "outcome": "Beschwerde abgewiesen; Zuschlagsentscheid bleibt bestehen.",
    "case_type": "public procurement appeal",
    "summary": (
        "The court rejected a procurement appeal because the contracting authority "
        "documented its scoring method, heard the complainant, and stayed within "
        "the reviewable discretion for qualitative award criteria."
    ),
    "related_precedents": [
        {
            "case_id": "BGer 2C_698/2019",
            "court": "Swiss Federal Supreme Court",
            "decision_date": "2020-05-04",
            "relevance_score": 0.88,
            "reason": "Explains court restraint when reviewing procurement scoring discretion.",
            "citation": "BGer 2C_698/2019 E. 4.3",
        },
        {
            "case_id": "BGE 141 III 28",
            "court": "Swiss Federal Supreme Court",
            "decision_date": "2015-01-20",
            "relevance_score": 0.82,
            "reason": "Sets the grounding standard for arbitrariness review.",
            "citation": "BGE 141 III 28 E. 3.2.4",
        },
        {
            "case_id": "BVGer B-1185/2022",
            "court": "Federal Administrative Court",
            "decision_date": "2022-09-15",
            "relevance_score": 0.74,
            "reason": "Compares documentation duties for qualitative procurement criteria.",
            "citation": "BVGer B-1185/2022 E. 6.1",
        },
    ],
    "research_packet": {
        "packet_id": "legal-packet-bger-4a-123-2025",
        "title": "Procurement appeal research packet for BGer 4A_123/2025",
        "key_questions": [
            "Was the award scoring sufficiently documented?",
            "Did the authority respect the right to be heard?",
            "Which precedents control arbitrariness review in procurement scoring?",
        ],
        "grounded_summary": (
            "The decision is useful for procurement-review research because it links "
            "award-criteria documentation, right-to-be-heard analysis, and the narrow "
            "arbitrariness standard applied by Swiss courts."
        ),
        "citation_check_status": "all cited authorities grounded in evidence snippets",
        "recommended_next_step": "Compare with BGer 2C_698/2019 before advising on an appeal strategy.",
    },
    "evidence": [
        {
            "id": "ev-metadata",
            "label": "Court and decision metadata",
            "page": 1,
            "text": "Bundesgericht, I. zivilrechtliche Abteilung, Urteil 4A_123/2025 vom 12. November 2025.",
        },
        {
            "id": "ev-legal-basis",
            "label": "Legal basis",
            "page": 2,
            "text": "Die Beschwerdefuehrerin beruft sich auf Art. 9 BV, Art. 29 Abs. 2 BV und Art. 53 IVoeB.",
        },
        {
            "id": "ev-citation-standard",
            "label": "Cited precedent standard",
            "page": 4,
            "text": "Das Gericht verweist auf BGE 141 III 28 E. 3.2.4 und BGE 143 III 65 E. 5.2 zur Willkuerpruefung.",
        },
        {
            "id": "ev-outcome",
            "label": "Outcome",
            "page": 7,
            "text": "Die Beschwerde wird abgewiesen; der Zuschlagsentscheid bleibt bestehen.",
        },
    ],
    "validation": {
        "schema_name": "legal.decision.v1",
        "schema_valid": True,
        "provider": "fake",
        "parser": "fixture+citation-check",
        "source_available": False,
        "pdf_page_count": None,
    },
    "display": {
        "regeste": (
            "Oeffentliche Beschaffung; gerichtliche Ueberpruefung der Bewertung "
            "qualitativer Zuschlagskriterien. Die Vergabebehoerde verletzt weder "
            "das Willkuerverbot noch den Anspruch auf rechtliches Gehoer, wenn sie "
            "die Bewertungsmethode nachvollziehbar dokumentiert und den Parteien "
            "die massgeblichen Gruende des Zuschlagsentscheids offenlegt."
        ),
        "formatted_citation": "BGer 4A_123/2025, Urteil vom 12.11.2025, E. 3.2",
        "citation_confidence": "3/3 citations grounded",
        "recommended_action": "Prepare research packet",
        "research_status": "Ready for precedent review",
    },
}


LEGAL_SAMPLE_TEXT = """
Bundesgericht, I. zivilrechtliche Abteilung, Urteil 4A_123/2025 vom 12. November 2025.
Alpine Bau AG gegen Kantonale Vergabestelle Bern. Die Beschwerdefuehrerin beruft sich
auf Art. 9 BV, Art. 29 Abs. 2 BV und Art. 53 IVoeB. Das Gericht verweist auf
BGE 141 III 28 E. 3.2.4 und BGE 143 III 65 E. 5.2 zur Willkuerpruefung.
Die Beschwerde wird abgewiesen; der Zuschlagsentscheid bleibt bestehen.
"""


def build_legal_decision_payload() -> dict[str, object]:
    return deepcopy(LEGAL_BGER_4A_123_2025_DECISION)
