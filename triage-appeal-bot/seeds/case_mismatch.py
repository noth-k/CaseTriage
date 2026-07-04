"""CASE-MISMATCH-001 — reasoning claims 22 frontline staff, payroll PDF should show 5.

Tests the AI's ability to cross-reference reason_for_appeal against attached
payroll documentation. Requires a payroll PDF showing 5 staff to be uploaded
to s3://<bucket>/documents/CASE-MISMATCH-001/ and a matching AppealDocuments row.
"""
from datetime import datetime, timezone


CASE_REF = "CASE-MISMATCH-001"
UEN = "201534567C"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Tampines Community Health Clinic Pte Ltd",
        "ssic": "86202",
        "ssic_description": "General medical services (e.g. clinics)",
        "requested_quantity": 2000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We operate a community health clinic in Tampines providing "
            "outpatient services to elderly patients with chronic "
            "conditions. We have 22 frontline clinical staff including "
            "doctors, nurses, and care assistants who require N95 masks "
            "for patient consultations. Given the elevated transmission "
            "risk in our patient population, we are requesting 2,000 N95 "
            "masks to cover the next 4 weeks. Attached is our latest "
            "payroll record confirming our staffing levels."
        ),
        "num_employees": 22,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
