"""CASE-HIGH-VALID-002 — MOH-contracted dialysis centre, multi-session frontline rotation."""
from datetime import datetime, timezone


CASE_REF = "CASE-HIGH-VALID-002"
UEN = "198812345K"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Eastside Community Dialysis Centre Pte Ltd",
        "ssic": "86204",
        "ssic_description": "Day surgical centres and specialised medical services",
        "requested_quantity": 1500,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We operate a 24-hour community dialysis centre serving chronic "
            "kidney disease patients across three daily treatment sessions. "
            "Our clinical staff (renal nurses, technicians, attending "
            "physicians) provide direct hands-on care in close-contact "
            "treatment rooms where aerosol-generating procedures are routine. "
            "Patients are immunocompromised and treated for several hours per "
            "session. Following MOH's outbreak protocol for clinical "
            "settings, frontline staff require fresh respirators per session. "
            "Requesting allocation to cover our clinical rotation across all "
            "three daily sessions for the duration of the outbreak response "
            "window."
        ),
        "num_employees": 25,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
