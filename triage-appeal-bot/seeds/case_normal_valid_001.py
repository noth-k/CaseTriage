"""CASE-NORMAL-VALID-001 — MOM essential-services cleaning contractor, per-job N95 use."""
from datetime import datetime, timezone


CASE_REF = "CASE-NORMAL-VALID-001"
UEN = "201789012E"
PRIORITY = "normal"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "CleanGuard Disinfection Services Pte Ltd",
        "ssic": "81210",
        "ssic_description": "General cleaning services of buildings",
        "requested_quantity": 1200,
        "contracted_agency": "Ministry of Manpower",
        "reason_for_appeal": (
            "We are a licensed cleaning services contractor providing post-"
            "occupancy disinfection of public housing units flagged for "
            "outbreak exposure under MOM's essential services scheme. Our "
            "cleaning operatives work in confined indoor spaces handling "
            "potentially contaminated surfaces, soft furnishings, and "
            "ventilation fixtures. Per MOM's essential services PPE "
            "guidance, operatives in confirmed exposure environments require "
            "N95 respirators per cleaning job. Requesting allocation to "
            "cover our active operative rotation across the anticipated job "
            "volume during the outbreak response window."
        ),
        "num_employees": 40,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
