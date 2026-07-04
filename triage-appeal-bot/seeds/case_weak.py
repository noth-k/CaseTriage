"""CASE-WEAK-001 — low-exposure retail, vague reason, oversized speculative ask, no docs."""
from datetime import datetime, timezone


CASE_REF = "CASE-WEAK-001"
UEN = "201998765B"
PRIORITY = "normal"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    # contracted_agency intentionally omitted — retail boutique not contracted to any agency.
    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Orchard Boutique Apparel Pte Ltd",
        "ssic": "47711",
        "ssic_description": "Retail sale of clothing for adults",
        "requested_quantity": 5000,
        "reason_for_appeal": (
            "We run a small boutique clothing store in Orchard. We would "
            "like to request masks so that our 3 staff and any walk-in "
            "customers can feel safe while shopping. We are not in a high-"
            "exposure setting but we believe having masks available would "
            "be good for our brand image and customer experience. We are "
            "requesting 5,000 masks to cover the next 2 months. We have "
            "not attached any supporting documents."
        ),
        "num_employees": 3,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
