"""CASE-AGENCY-001 — claims MOH contract; supporting letter is actually from MSF.

Tests the AI's ability to verify that supporting documents originate from the
claimed contracted_agency. Requires the contradictory MSF letter PDF to be
uploaded to s3://<bucket>/documents/CASE-AGENCY-001/ and a matching
AppealDocuments row.
"""
from datetime import datetime, timezone


CASE_REF = "CASE-AGENCY-001"
UEN = "201888999E"
PRIORITY = "high"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Outreach Health Services Pte Ltd",
        "ssic": "86909",
        "ssic_description": "Other human health services n.e.c.",
        "requested_quantity": 3000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We are a healthcare services provider contracted with the "
            "Ministry of Health to deliver outpatient screening services "
            "across multiple community sites. Under our MOH contract we "
            "are required to maintain N95 stock for screening staff. We "
            "are requesting 3,000 N95 masks to fulfil our contractual "
            "obligations over the next 6 weeks. Attached is our current "
            "agency engagement letter confirming the contract."
        ),
        "num_employees": 28,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
