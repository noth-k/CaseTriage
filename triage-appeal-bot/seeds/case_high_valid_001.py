"""CASE-HIGH-VALID-001 — MOH-contracted step-down care, frontline N95 ask within outbreak window."""
from datetime import datetime, timezone


CASE_REF = "CASE-HIGH-VALID-001"
UEN = "201245678H"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Westwood Step-Down Care Pte Ltd",
        "ssic": "87104",
        "ssic_description": "Community hospitals and step-down care facilities",
        "requested_quantity": 600,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We are a 15-bed step-down care facility contracted under MOH's "
            "intermediate care framework, supporting elderly patients post-"
            "discharge from acute hospitals. Our frontline nursing and care "
            "staff work in close contact with medically vulnerable residents, "
            "several of whom are immunocompromised post-treatment. We operate "
            "across two shifts daily and need to cover the full 10-day "
            "outbreak response window. We have a small remaining stock from "
            "previous reserves but it will not last the response period. "
            "Requesting allocation of N95 respirators sufficient to cover "
            "our frontline rotation through the outbreak window."
        ),
        "num_employees": 15,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
