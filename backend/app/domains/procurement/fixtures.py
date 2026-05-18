from copy import deepcopy

from app.domains.procurement.supplier_matching import attach_supplier_matches_to_display


SIMAP_REDIRECT_URL = (
    "https://www.simap.ch/fr/redirect?"
    "context=eyJwYWdlIjoicHJvamVjdCIsInJvbGUiOm51bGwsIm9yZ0lkIjpudWxsLCJwcm9qZWN0SWQiOiJhZGI1M2JiNi0yZTg5LTQ5OGEtOGFkYy1hZDYyNjczNzI4NTAiLCJsb3RJZCI6bnVsbCwic3Vic2NyaXB0aW9uSWQiOm51bGx9"
)


TED_143002_NOTICE: dict[str, object] = {
    "header": {
        "publication_number": "143002-2026",
        "notice_uuid": "9c3ef2e1-8d80-4d7f-9d62-feb6b6048a38",
        "project_uuid": "adb53bb6-2e89-498a-8adc-ad6267372850",
        "notice_type": "call",
        "notice_subtype": 17,
        "version_id": "01",
        "dispatch_datetime": "2026-02-27T02:26:02+01:00",
        "notice_language": "FRA",
        "regulatory_basis": "32014L0025",
        "eforms_sdk_version": "eforms-sdk-1.12",
    },
    "publication": {
        "ojs_publication_id": "00143002-2026",
        "ojs_gazette_id": "42/2026",
        "publication_date": "2026-03-02",
    },
    "buyer": {
        "organization_ref": "ORG-0001",
        "name": "Swissgrid AG - Engineering & Construction",
        "email": "ausschreibungen-bau@swissgrid.ch",
        "website": "https://www.swissgrid.ch/de/home/about-us/procurement.html",
        "city": "Aarau",
        "country": "CHE",
        "is_utility": True,
    },
    "project": {
        "title": {
            "FRA": "TR1570, 220kV Muehleberg-St-Triphon, travaux de demontage et de montage pour l'assainissement de la ligne aerienne",
            "DEU": "TR1570, 220kV Muehleberg-St-Triphon, Demontage- und Montagearbeiten Freileitung zur Leitungssanierung",
        },
        "contract_nature": "works",
        "procedure_type": "open",
        "main_cpv": "45232210",
    },
    "lots": [
        {
            "id": "LOT-0001",
            "title": {
                "FRA": "Montage cordes HTLS du poste de St-Triphon (1570x271) au pylone 1570x237 (inclus)",
                "DEU": "Montage HTLS Leiterseile vom Unterwerk St-Triphon (1570x271) bis Mast 1570x237 (inkl.)",
            },
            "main_cpv": "45232210",
            "submission_deadline_date": "2026-04-24",
            "submission_deadline_time": "23:00:00+02:00",
            "document_access_restricted": True,
            "document_access_url": SIMAP_REDIRECT_URL,
            "awarding_criteria_fallback_note": {
                "FRA": "Les criteres d'adjudication sont definis dans les documents.",
            },
        },
        {
            "id": "LOT-0002",
            "title": {
                "FRA": "Montage cordes HTLS du pylone 1570x237 au pylone 1570x162",
                "DEU": "Montage HTLS Leiterseile vom Mast 1570x237 bis Mast 1570x162",
            },
            "main_cpv": "45232210",
            "submission_deadline_date": "2026-04-24",
            "submission_deadline_time": "23:00:00+02:00",
            "document_access_restricted": True,
            "document_access_url": SIMAP_REDIRECT_URL,
            "awarding_criteria_fallback_note": {
                "FRA": "Les criteres d'adjudication sont definis dans les documents.",
            },
        },
        {
            "id": "LOT-0003",
            "title": {
                "FRA": "Remplacement de chaines d'isolateurs entre Muehleberg et le poste de Botterens",
                "DEU": "Ersatz von Isolatorenketten zwischen Muehleberg und dem Unterwerk Botterens",
            },
            "main_cpv": "45232210",
            "submission_deadline_date": "2026-04-24",
            "submission_deadline_time": "23:00:00+02:00",
            "document_access_restricted": True,
            "document_access_url": SIMAP_REDIRECT_URL,
            "awarding_criteria_fallback_note": {
                "FRA": "Les criteres d'adjudication sont definis dans les documents.",
            },
        },
    ],
    "evidence": [
        {
            "id": "ev-title",
            "label": "Notice title and buyer",
            "page": 1,
            "text": "Nom officiel: Swissgrid AG - Engineering & Construction; Titre: TR1570, 220kV Muehleberg-St-Triphon.",
        },
        {
            "id": "ev-lots",
            "label": "Multi-lot structure",
            "page": 2,
            "text": "The notice contains LOT-0001, LOT-0002 and LOT-0003 as separate procurement lots.",
        },
        {
            "id": "ev-access",
            "label": "Restricted document access",
            "page": 3,
            "text": "L'acces a certains documents de marche est restreint; SIMAP redirect URL is present.",
        },
    ],
    "validation": {
        "schema_name": "procurement.notice.v1",
        "schema_valid": True,
        "provider": "fake",
        "parser": "pymupdf+cleanup",
        "source_available": False,
        "pdf_page_count": None,
    },
    "display": {
        "estimated_value": "CHF 4.8M",
        "deadline_label": "24 Apr 2026",
        "deadline_urgency": "Review window closed in sample data",
        "category_label": "High-voltage line works",
        "match_score": 86,
        "recommended_action": "Place bid",
        "review_status": "Positions need review",
        "review_reasons": [
            "Three lots match grid-line construction and maintenance capability.",
            "Submission deadline wording needs operator confirmation before handoff.",
            "Restricted SIMAP documents must be checked before a bid packet is sent.",
        ],
        "queue_note": "Deterministic TED fixture row for the portfolio demo.",
        "lot_reviews": [
            {
                "lot_id": "LOT-0001",
                "review_state": "Needs review",
                "evidence_count": 1,
                "document_access_label": "Restricted SIMAP",
            },
            {
                "lot_id": "LOT-0002",
                "review_state": "Ready",
                "evidence_count": 1,
                "document_access_label": "Restricted SIMAP",
            },
            {
                "lot_id": "LOT-0003",
                "review_state": "Ready",
                "evidence_count": 1,
                "document_access_label": "Restricted SIMAP",
            },
        ],
    },
}


def build_ted_143002_notice_payload() -> dict[str, object]:
    return attach_supplier_matches_to_display(deepcopy(TED_143002_NOTICE))
