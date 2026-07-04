"""CASE-NORMAL-VALID-003 — MOE-registered student care centre, extended-contact childcare PPE."""
from datetime import datetime, timezone


CASE_REF = "CASE-NORMAL-VALID-003"
UEN = "201145678F"
PRIORITY = "normal"


def seed(tables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()

    tables["Appeals"].put_item(Item={
        "case_ref_id": CASE_REF,
        "uen": UEN,
        "entity_name": "Bukit Timah Bright Minds Student Care Pte Ltd",
        "ssic": "85104",
        "ssic_description": "Student care services for primary schoolchildren",
        "requested_quantity": 200,
        "contracted_agency": "Ministry of Education",
        "reason_for_appeal": (
            "We are an MOE-registered student care centre serving primary "
            "school children at our Bukit Timah branch. Our care staff "
            "provide afternoon supervision, meal service, and homework "
            "guidance in classroom-style settings. While children are "
            "individually lower-risk, the high-density daily contact during "
            "the outbreak period creates cumulative exposure concerns for "
            "staff. MOE outbreak guidance recommends N95 use for staff in "
            "extended-contact childcare settings during community "
            "transmission. Requesting allocation to cover staff PPE needs "
            "through the operating days of the response window."
        ),
        "num_employees": 8,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    tables["PriorityList"].put_item(Item={"uen": UEN, "priority_tier": PRIORITY})
    print(f"  seeded {CASE_REF}")
