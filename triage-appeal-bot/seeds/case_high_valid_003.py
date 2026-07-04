"""CASE-HIGH-VALID-003 — MOH-contracted home palliative care, single-use respirator per visit."""
from datetime import datetime, timezone


CASE_REF = "CASE-HIGH-VALID-003"
UEN = "200634567M"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Western District Home Palliative Services Pte Ltd",
        "ssic": "86905",
        "ssic_description": "Home nursing services",
        "requested_quantity": 1000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We run an MOH-contracted home palliative care service "
            "supporting active patients with terminal illnesses across the "
            "western district. Our community nurses and care coordinators "
            "conduct multiple home visits daily, many to medically fragile "
            "patients in close-contact settings (positioning, wound care, "
            "administration of injectables). Per MOH community care PPE "
            "guidance, each home visit during outbreak conditions requires a "
            "dedicated N95 respirator and respirators cannot be reused "
            "between households. Requesting allocation to support our "
            "nursing rotation through the active outbreak response window."
        ),
        "num_employees": 18,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
