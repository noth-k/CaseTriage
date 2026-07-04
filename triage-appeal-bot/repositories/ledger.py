"""ResourceLedger reads + LedgerEntries writes + the atomic reserve helper."""
from decimal import Decimal

from botocore.exceptions import ClientError

from models.ledger import LedgerEntry, ResourceLedger

from ._util import decode_dynamodb, encode_for_dynamodb

from constants import TABLES


def get_resource_ledger(ledger_table, resource_type: str) -> ResourceLedger:
    response = ledger_table.get_item(Key={"resource_type": resource_type})
    item = response.get("Item")
    if not item:
        raise ValueError(f"Resource ledger row not found for resource_type={resource_type}")
    return ResourceLedger(**decode_dynamodb(item))


def create_ledger_entry(entries_table, entry: LedgerEntry) -> None:
    item = encode_for_dynamodb(entry.model_dump())
    entries_table.put_item(Item=item)


def reserve_on_resource_ledger(ledger_table, resource_type: str, amount: float) -> None:
    """Atomically increment reserved_stock and decrement total_available_stock.

    Conditional on total_available_stock >= amount so we never go negative,
    even if multiple adjudications race for the same resource.
    """
    decimal_amount = Decimal(str(amount))
    try:
        ledger_table.update_item(
            Key={"resource_type": resource_type},
            UpdateExpression=(
                "SET reserved_stock = reserved_stock + :amt, "
                "total_available_stock = total_available_stock - :amt"
            ),
            ConditionExpression="total_available_stock >= :amt",
            ExpressionAttributeValues={":amt": decimal_amount},
        )
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                f"Cannot reserve {amount} from {resource_type}: insufficient available stock"
            ) from e
        raise


def reserve_atomically(
    ddb_resource,
    resource_type: str,
    entry: LedgerEntry,
) -> bool:
    """Reserve stock and write the audit entry in one DynamoDB transaction.

    The entry is written conditional on its entry_id not already existing,
    making the call idempotent: passing the same entry on a retry is a no-op.
    The ledger update is conditional on sufficient stock.

    Returns True if the reserve was applied, False if the entry was already
    on file (idempotent retry). Raises ValueError on insufficient stock.
    """
    # Pass raw Python values: boto3.resource("dynamodb").meta.client has the
    # high-level AttributeValue auto-serializer registered on its events, so
    # pre-wrapping in wire format would cause double-serialization (every
    # value becomes a Map and DynamoDB rejects the expression).
    client = ddb_resource.meta.client
    decimal_amount = Decimal(str(entry.amount))
    entry_item = encode_for_dynamodb(entry.model_dump())

    try:
        client.transact_write_items(
            TransactItems=[
                {
                    "Put": {
                        "TableName": TABLES["LedgerEntries"],
                        "Item": entry_item,
                        "ConditionExpression": "attribute_not_exists(entry_id)",
                    }
                },
                {
                    "Update": {
                        "TableName": TABLES["ResourceLedger"],
                        "Key": {"resource_type": resource_type},
                        "UpdateExpression": (
                            "SET reserved_stock = reserved_stock + :amt, "
                            "total_available_stock = total_available_stock - :amt"
                        ),
                        "ConditionExpression": "total_available_stock >= :amt",
                        "ExpressionAttributeValues": {":amt": decimal_amount},
                    }
                },
            ]
        )
        return True
    except ClientError as e:
        if e.response["Error"]["Code"] != "TransactionCanceledException":
            raise
        reasons = e.response.get("CancellationReasons", [])
        # Slot 0 = entry put; slot 1 = ledger update.
        entry_failed = len(reasons) > 0 and reasons[0].get("Code") == "ConditionalCheckFailed"
        stock_failed = len(reasons) > 1 and reasons[1].get("Code") == "ConditionalCheckFailed"
        if entry_failed and not stock_failed:
            return False
        if stock_failed:
            raise ValueError(
                f"Cannot reserve {entry.amount} from {resource_type}: insufficient available stock"
            ) from e
        raise
