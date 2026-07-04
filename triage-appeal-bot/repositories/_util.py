"""DynamoDB <-> Python type conversion helpers.

DynamoDB returns numbers as Decimal and rejects native floats on writes,
so we coerce on the way out (decode) and the way in (encode).
"""
from decimal import Decimal
from typing import Any


def decode_dynamodb(item: Any) -> Any:
    """Recursively replace Decimal with int/float so Pydantic can validate."""
    if isinstance(item, list):
        return [decode_dynamodb(i) for i in item]
    if isinstance(item, dict):
        return {k: decode_dynamodb(v) for k, v in item.items()}
    if isinstance(item, Decimal):
        if item % 1 == 0:
            return int(item)
        return float(item)
    return item


def encode_for_dynamodb(item: Any) -> Any:
    """Recursively replace floats with Decimal and drop None values."""
    if isinstance(item, list):
        return [encode_for_dynamodb(i) for i in item]
    if isinstance(item, dict):
        return {
            k: encode_for_dynamodb(v)
            for k, v in item.items()
            if v is not None
        }
    if isinstance(item, float):
        return Decimal(str(item))
    return item
