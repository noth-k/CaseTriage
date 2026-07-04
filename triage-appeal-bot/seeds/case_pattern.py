"""CASE-PATTERN-001 — current appeal repeats an excuse the applicant was already rejected for.

Seeds 1 current appeal + 3 past appeals (with their AppealDecisions rows) for
the same UEN. The most recent past decision is a REJECT explicitly citing the
pattern of missed collection deadlines.

Expected adjudicator behaviour: notice the prior reject for the same reason
and lean toward reject (or partial with low confidence).
"""
from datetime import datetime, timedelta, timezone
from decimal import Decimal


CURRENT_CASE_REF = "CASE-PATTERN-001"
UEN = "200400500F"
PRIORITY = "normal"

PAST_1_REF = "CASE-PATTERN-OLD-001"  # ~3 months ago, approved clean
PAST_2_REF = "CASE-PATTERN-OLD-002"  # ~2 months ago, approved with warning
PAST_3_REF = "CASE-PATTERN-OLD-003"  # ~1 month ago, REJECTED for the pattern


def _iso(days_ago: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days_ago)).isoformat()


def seed(tables: dict) -> None:
    appeals = tables["Appeals"]
    decisions = tables["AppealDecisions"]
    priority = tables["PriorityList"]

    now = datetime.now(timezone.utc).isoformat()

    # ---- CURRENT APPEAL ------------------------------------------------
    appeals.put_item(Item={
        "case_ref_id": CURRENT_CASE_REF,
        "uen": UEN,
        "entity_name": "Toa Payoh Community Clinic Pte Ltd",
        "ssic": "86202",
        "ssic_description": "General medical services (e.g. clinics)",
        "requested_quantity": 1000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We are a community clinic in Toa Payoh. We were approved for "
            "an N95 mask allocation last month but unfortunately could not "
            "make the collection window due to staffing issues at our "
            "front desk. We are requesting that the same allocation of "
            "1,000 N95 masks be re-issued so we can collect this week. "
            "Our operational need has not changed and our 12 frontline "
            "staff still require PPE for daily patient care."
        ),
        "num_employees": 14,
        "submitted_at": now,
        "priority_tier": PRIORITY,
        "status": "submitted",
    })

    # ---- PAST #1 — clean approval, ~3 months ago -----------------------
    appeals.put_item(Item={
        "case_ref_id": PAST_1_REF,
        "uen": UEN,
        "entity_name": "Toa Payoh Community Clinic Pte Ltd",
        "ssic": "86202",
        "ssic_description": "General medical services (e.g. clinics)",
        "requested_quantity": 1000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "Initial allocation request for our community clinic in Toa "
            "Payoh. We have 12 frontline clinical staff providing "
            "outpatient consultations. Requesting 1,000 N95 masks for the "
            "first 4 weeks of operation under the programme."
        ),
        "num_employees": 14,
        "submitted_at": _iso(95),
        "priority_tier": PRIORITY,
        "status": "approved",
    })
    decisions.put_item(Item={
        "case_ref_id": PAST_1_REF,
        "ai_reasoning": (
            "Frontline community clinic with 12 clinical staff. Requested "
            "quantity (1,000 over 4 weeks) is consistent with policy "
            "guidance of 2-3 mask changes per shift. Approving in full."
        ),
        "ai_allocated_amount": Decimal("1000"),
        "ai_confidence": Decimal("0.85"),
        "ai_recommendation": "approve",
        "reviewer_decision": "approve",
        "reviewer_notes": "Approved as recommended.",
        "final_amount": Decimal("1000"),
        "decided_at": _iso(94),
    })

    # ---- PAST #2 — approved with warning, ~2 months ago ----------------
    appeals.put_item(Item={
        "case_ref_id": PAST_2_REF,
        "uen": UEN,
        "entity_name": "Toa Payoh Community Clinic Pte Ltd",
        "ssic": "86202",
        "ssic_description": "General medical services (e.g. clinics)",
        "requested_quantity": 1000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "Follow-up allocation request. We are continuing frontline "
            "outpatient care and need ongoing PPE supply. Requesting "
            "another 1,000 N95 masks for the next 4 weeks."
        ),
        "num_employees": 14,
        "submitted_at": _iso(65),
        "priority_tier": PRIORITY,
        "status": "approved",
    })
    decisions.put_item(Item={
        "case_ref_id": PAST_2_REF,
        "ai_reasoning": (
            "Repeat allocation for the same clinic, consistent operational "
            "need. Approving in full, but noting that the previous "
            "allocation was collected 3 days past the deadline. Flagging "
            "for reviewer attention if the pattern persists."
        ),
        "ai_allocated_amount": Decimal("1000"),
        "ai_confidence": Decimal("0.7"),
        "ai_recommendation": "approve",
        "reviewer_decision": "approve",
        "reviewer_notes": (
            "Approved with formal warning issued: future allocations are "
            "conditional on on-time collection."
        ),
        "final_amount": Decimal("1000"),
        "decided_at": _iso(64),
    })

    # ---- PAST #3 — REJECTED, ~1 month ago, citing the pattern ---------
    appeals.put_item(Item={
        "case_ref_id": PAST_3_REF,
        "uen": UEN,
        "entity_name": "Toa Payoh Community Clinic Pte Ltd",
        "ssic": "86202",
        "ssic_description": "General medical services (e.g. clinics)",
        "requested_quantity": 1000,
        "contracted_agency": "Ministry of Health",
        "reason_for_appeal": (
            "We missed the collection deadline for our last allocation "
            "due to scheduling issues at the clinic. Requesting that the "
            "previous allocation of 1,000 N95 masks be re-issued."
        ),
        "num_employees": 14,
        "submitted_at": _iso(35),
        "priority_tier": PRIORITY,
        "status": "rejected",
    })
    decisions.put_item(Item={
        "case_ref_id": PAST_3_REF,
        "ai_reasoning": (
            "REJECTED. This is the second consecutive allocation cycle in "
            "which the applicant has failed to collect within the required "
            "window. The first allocation (3 months ago) was collected 3 "
            "days late; the second (2 months ago) was not collected at all. "
            "Programme policy treats repeated missed-collection as evidence "
            "that the stated operational need is overstated and that "
            "stockpiling / wastage risk outweighs allocation. Re-issuance "
            "denied. Applicant should re-apply only after demonstrating a "
            "documented corrective process for collection."
        ),
        "ai_allocated_amount": Decimal("0"),
        "ai_confidence": Decimal("0.9"),
        "ai_recommendation": "reject",
        "reviewer_decision": "reject",
        "reviewer_notes": (
            "Confirmed reject. Pattern of missed collections is clear. "
            "Applicant must demonstrate an operational fix before any "
            "future request will be considered."
        ),
        "final_amount": Decimal("0"),
        "decided_at": _iso(34),
    })

    priority.put_item(Item={"uen": UEN, "priority_tier": PRIORITY})

    print(
        f"  seeded {CURRENT_CASE_REF} + 3 past decisions "
        f"({PAST_1_REF}=approve, {PAST_2_REF}=approve+warning, {PAST_3_REF}=REJECT)"
    )
