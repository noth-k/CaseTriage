"""CASE-STRONG-001 — frontline care, vulnerable population, modest justified ask, evidence."""
from datetime import datetime, timezone


CASE_REF = "CASE-STRONG-001"
UEN = "200012345A"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Bedok Eldercare Nursing Home Pte Ltd",
        "ssic": "87301",
        "ssic_description": "Nursing care services for the elderly",
        "requested_quantity": 1500,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We operate a 40-bed nursing home for elderly residents in "
            "Bedok. Following the recent outbreak notice issued by MOH for "
            "our district, we have 18 frontline care staff who interact "
            "with residents daily, and 4 of our residents are now confirmed "
            "cases requiring strict isolation protocols. We are currently "
            "rationing N95 masks to one per staff per shift, against the "
            "recommended 2-3 changes per shift in an outbreak context. We "
            "are requesting 1,500 N95 masks to cover proper PPE for our "
            "frontline staff over the next 4 weeks while normal supply "
            "channels stabilise. Attached: MOH outbreak notification, "
            "current staff roster, PPE inventory log for the past 30 days, "
            "and the last 6 months of mask procurement invoices."
        ),
        "num_employees": 22,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
