"""Seed local test data into DynamoDB.

Usage: python seed.py

Auto-discovers every ``case_*.py`` module under ``seeds/`` and calls its
``seed(tables)`` function. Also seeds a baseline ``ResourceLedger`` row for
``n95_masks`` so the adjudicator has stock to allocate against.
"""
import importlib
import os
import pkgutil
from decimal import Decimal

import boto3
from dotenv import load_dotenv

import seeds

from constants import RESOURCE_TYPE, TABLES
TOTAL_STOCK = Decimal("100000")


def _seed_resource_ledger(tables: dict) -> None:
    tables["ResourceLedger"].put_item(Item={
        "resource_type": RESOURCE_TYPE,
        "total_stock": TOTAL_STOCK,
        "reserved_stock": Decimal("0"),
        "total_available_stock": TOTAL_STOCK,
    })
    print(f"  seeded ResourceLedger[{RESOURCE_TYPE}] = {TOTAL_STOCK}")


def main() -> None:
    load_dotenv()
    region = os.environ["AWS_REGION"]

    ddb = boto3.resource("dynamodb", region_name=region)
    tables = {name: ddb.Table(name) for name in TABLES.values()}

    print("Seeding ResourceLedger…")
    _seed_resource_ledger(tables)

    print("Seeding cases…")
    for module_info in pkgutil.iter_modules(seeds.__path__):
        if not module_info.name.startswith("case_"):
            continue
        module = importlib.import_module(f"seeds.{module_info.name}")
        seed_fn = getattr(module, "seed", None)
        if seed_fn is None:
            print(f"  skipped seeds.{module_info.name} (no seed() function)")
            continue
        seed_fn(tables)

    print("Done.")


if __name__ == "__main__":
    main()
