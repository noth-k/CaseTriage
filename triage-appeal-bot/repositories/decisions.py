"""AppealDecisions read/write access."""
from typing import Optional

from botocore.exceptions import ClientError

from models.decision import AppealDecision

from ._util import decode_dynamodb, encode_for_dynamodb


def get_decision(decisions_table, case_ref_id: str) -> Optional[AppealDecision]:
    response = decisions_table.get_item(Key={"case_ref_id": case_ref_id})
    item = response.get("Item")
    if not item:
        return None
    return AppealDecision(**decode_dynamodb(item))


def write_decision(decisions_table, decision: AppealDecision) -> None:
    """Conditional put: only write if no decision exists yet for this case.

    Raises ValueError if a decision is already on file (idempotency backstop
    for the early-exit check in adjudicate()).
    """
    item = encode_for_dynamodb(decision.model_dump())
    try:
        decisions_table.put_item(
            Item=item,
            ConditionExpression="attribute_not_exists(case_ref_id)",
        )
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                f"Decision already exists for case {decision.case_ref_id}"
            ) from e
        raise
