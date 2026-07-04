"""CASE-NORMAL-VALID-002 — MOM-licensed dormitory operator, daily health-rounds rotation."""
from datetime import datetime, timezone


CASE_REF = "CASE-NORMAL-VALID-002"
UEN = "199923456A"
PRIORITY = "normal"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Pioneer Dormitory Management Pte Ltd",
        "ssic": "55900",
        "ssic_description": "Other accommodation n.e.c. (incl. workers' dormitories)",
        "requested_quantity": 350,
        "contracted_agency": "Ministry of Manpower",
        "reason_for_appeal": (
            "We operate a foreign worker dormitory facility housing several "
            "hundred residents, contracted to provide on-site welfare and "
            "minor medical support. Our dormitory staff conduct daily room-"
            "by-room health checks, common-area sanitation oversight, and "
            "isolation room support when residents present symptoms. While "
            "the work is not frontline clinical, prolonged close contact "
            "with a high-density resident population during the outbreak "
            "window creates elevated exposure risk. Per MOM dormitory "
            "operator guidance, staff conducting health rounds during "
            "active outbreak periods should wear N95 respirators. "
            "Requesting allocation sufficient to cover our daily health-"
            "rounds rotation through the response window."
        ),
        "num_employees": 12,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
