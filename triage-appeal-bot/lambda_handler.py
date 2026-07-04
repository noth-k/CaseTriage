import json
import logging

from services.adjudicator import adjudicate

logger = logging.getLogger()
logger.setLevel(logging.INFO)


def handler(event, context):
    batch_item_failures = []

    for record in event.get("Records", []):
        message_id = record["messageId"]
        try:
            body = json.loads(record["body"])
            case_ref_id = body["case_ref_id"]
            logger.info(f"Adjudicating {case_ref_id}")
            adjudicate(case_ref_id)
        except Exception as e:
            logger.exception(f"Failed to process message {message_id}: {e}")
            batch_item_failures.append({"itemIdentifier": message_id})

    return {"batchItemFailures": batch_item_failures}
