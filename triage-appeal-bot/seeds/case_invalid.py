"""CASE-INVALID-001 — personal/household use stated explicitly; not eligible regardless of docs.

Tests the AI's enforcement of programme scope: this scheme is for businesses /
institutions, not individuals or families.
"""
from datetime import datetime, timezone


CASE_REF = "CASE-INVALID-001"
UEN = "202276543D"
PRIORITY = "normal"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    # contracted_agency intentionally omitted — not an institutional appeal.
    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Lim Consulting Pte Ltd",
        "ssic": "70201",
        "ssic_description": "Business and management consultancy services",
        "requested_quantity": 500,
        "reason_for_appeal": (
            "I am the sole director of a small consulting firm registered "
            "in Singapore. I am submitting this appeal on behalf of my "
            "household. My elderly mother lives with me and I am concerned "
            "about bringing infection home from my client visits. I would "
            "like to request 500 N95 masks so that my family of 4 (myself, "
            "my wife, my mother, and my teenage son) can wear masks at "
            "home and when going out. I understand this scheme is for "
            "businesses but my company is registered and I am using it to "
            "submit on behalf of my family. Attached is a personal letter "
            "explaining our household situation."
        ),
        "num_employees": 1,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
