"""Appeals + AppealDecisions read access (decisions are only READ here for
history; writes live in repositories/decisions.py)."""
from models.appeal import Appeal
from models.decision import AppealDecision

from ._util import decode_dynamodb


def get_appeal(appeals_table, case_ref_id: str) -> Appeal:
    response = appeals_table.get_item(Key={"case_ref_id": case_ref_id})
    item = response.get("Item")
    if not item:
        raise ValueError(f"Appeal not found for case_ref_id={case_ref_id}")
    return Appeal(**decode_dynamodb(item))


def get_past_decisions_for_uen(
    appeals_table,
    decisions_table,
    uen: str,
    exclude_case_ref_id: str,
) -> list[dict]:
    """Compact metadata for past decisions on appeals submitted under the same UEN.

    Uses the uen-index GSI (KEYS_ONLY projection) so we only pay RCUs for the
    rows that actually match this UEN — not every row in Appeals.
    """
    case_ref_ids: list[str] = []
    last_evaluated_key = None
    while True:
        kwargs = {
            "IndexName": "uen-index",
            "KeyConditionExpression": "#u = :uen",
            "FilterExpression": "case_ref_id <> :exclude",
            "ExpressionAttributeNames": {"#u": "uen"},
            "ExpressionAttributeValues": {
                ":uen": uen,
                ":exclude": exclude_case_ref_id,
            },
        }
        if last_evaluated_key is not None:
            kwargs["ExclusiveStartKey"] = last_evaluated_key
        response = appeals_table.query(**kwargs)
        case_ref_ids.extend(item["case_ref_id"] for item in response.get("Items", []))
        last_evaluated_key = response.get("LastEvaluatedKey")
        if last_evaluated_key is None:
            break

    past: list[dict] = []
    for cref in case_ref_ids:
        d = decisions_table.get_item(Key={"case_ref_id": cref})
        item = d.get("Item")
        if not item:
            continue
        decision = AppealDecision(**decode_dynamodb(item))
        outcome = decision.reviewer_decision or decision.ai_recommendation
        amount = (
            decision.final_amount
            if decision.final_amount is not None
            else decision.ai_allocated_amount
        )
        past.append({
            "case_ref_id": decision.case_ref_id,
            "decided_at": decision.decided_at,
            "outcome": outcome,
            "amount": amount,
            "reviewer_notes": decision.reviewer_notes,
        })

    past.sort(key=lambda d: d["decided_at"])
    return past
