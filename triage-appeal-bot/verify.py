"""Dry-run data fetch for one case_ref_id.

Hits DynamoDB + S3 (read-only) and prints exactly what the adjudicator
would assemble before calling Bedrock. Does NOT call Bedrock and does NOT
write anything.

Usage: python verify.py <case_ref_id>
"""
import os
import sys

import boto3
from dotenv import load_dotenv

from repositories import appeals as appeals_repo
from repositories import documents as documents_repo
from repositories import ledger as ledger_repo
from repositories import policies as policies_repo
from services.adjudicator import RESOURCE_TYPE
from services.pdf_extractor import extract_text_from_pdf_bytes


# How much of each text blob to show. Set to None to print full text.
PREVIEW_CHARS = 500


def _section(title: str) -> None:
    print()
    print("=" * 72)
    print(title)
    print("=" * 72)


def _preview(text: str) -> str:
    if PREVIEW_CHARS is None or len(text) <= PREVIEW_CHARS:
        return text
    return text[:PREVIEW_CHARS] + f"\n... [{len(text) - PREVIEW_CHARS} more chars]"


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python verify.py <case_ref_id>", file=sys.stderr)
        return 1
    case_ref_id = sys.argv[1]

    load_dotenv()
    region = os.environ["AWS_REGION"]
    bucket = os.environ["S3_BUCKET"]

    ddb = boto3.resource("dynamodb", region_name=region)
    s3 = boto3.client("s3", region_name=region)

    appeals_table = ddb.Table("Appeals")
    documents_table = ddb.Table("AppealDocuments")
    decisions_table = ddb.Table("AppealDecisions")
    ledger_table = ddb.Table("ResourceLedger")

    print(f"Verifying case_ref_id = {case_ref_id}")
    print(f"Region = {region}, bucket = {bucket}, resource_type = {RESOURCE_TYPE}")

    # 1. Appeal row
    _section("1. APPEAL ROW")
    try:
        appeal = appeals_repo.get_appeal(appeals_table, case_ref_id)
    except Exception as e:
        print(f"  ERROR: {e}")
        return 1
    for k, v in appeal.model_dump().items():
        if isinstance(v, str) and len(v) > 200:
            print(f"  {k}: {v[:200]}... [{len(v) - 200} more chars]")
        else:
            print(f"  {k}: {v}")

    # 2. Document metadata
    _section("2. APPEAL DOCUMENTS METADATA")
    docs = documents_repo.get_documents_for_case(documents_table, case_ref_id)
    if not docs:
        print("  (no documents on file)")
    else:
        for i, d in enumerate(docs, 1):
            print(f"  [{i}] document_type={d.document_type}")
            print(f"      document_id={d.document_id}")
            print(f"      s3://{d.s3_bucket}/{d.s3_key}")
            print(f"      uploaded_at={d.uploaded_at}")

    # 3. Document text (S3 download + PDF extraction)
    if docs:
        _section(f"3. DOCUMENT TEXT (first {PREVIEW_CHARS} chars each)")
        for d in docs:
            print(f"\n  --- {d.document_type}: s3://{d.s3_bucket}/{d.s3_key} ---")
            try:
                data = documents_repo.download_from_s3(s3, d.s3_bucket, d.s3_key)
                text = extract_text_from_pdf_bytes(data)
                print(_preview(text) if text.strip() else "  (no extractable text)")
            except Exception as e:
                print(f"  ERROR: {e}")

    # 4. Policies
    _section(f"4. POLICIES from s3://{bucket}/policies/ (first {PREVIEW_CHARS} chars each)")
    try:
        policies = policies_repo.fetch_all_policies(s3, bucket)
    except Exception as e:
        print(f"  ERROR fetching policies: {e}")
        policies = []
    if not policies:
        print("  (no policy files found under policies/)")
    for key, body in policies:
        print(f"\n  --- {key} ---")
        try:
            if key.lower().endswith(".pdf"):
                text = extract_text_from_pdf_bytes(body)
            else:
                text = body.decode("utf-8")
            print(_preview(text) if text.strip() else "  (no extractable text)")
        except Exception as e:
            print(f"  ERROR: {e}")

    # 5. Resource ledger
    _section("5. RESOURCE LEDGER")
    try:
        rl = ledger_repo.get_resource_ledger(ledger_table, RESOURCE_TYPE)
        for k, v in rl.model_dump().items():
            print(f"  {k}: {v}")
    except Exception as e:
        print(f"  ERROR: {e}")

    # 6. Past decisions for this UEN
    _section(f"6. PAST DECISIONS for UEN {appeal.uen}")
    try:
        past = appeals_repo.get_past_decisions_for_uen(
            appeals_table, decisions_table, appeal.uen, case_ref_id
        )
    except Exception as e:
        print(f"  ERROR: {e}")
        past = []
    if not past:
        print("  (no prior decisions on file)")
    for p in past:
        print(
            f"  - {p['decided_at']} | outcome={p['outcome']} "
            f"| amount={p['amount']} | case={p['case_ref_id']}"
        )

    print()
    print("Done. If you reached here without errors, the data layer is healthy.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
