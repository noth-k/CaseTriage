"""AppealDocuments table + S3 download for the document blobs they point at."""
from models.document import AppealDocument

from ._util import decode_dynamodb


def get_documents_for_case(documents_table, case_ref_id: str) -> list[AppealDocument]:
    response = documents_table.query(
        KeyConditionExpression="case_ref_id = :c",
        ExpressionAttributeValues={":c": case_ref_id},
    )
    return [
        AppealDocument(**decode_dynamodb(item))
        for item in response.get("Items", [])
    ]


def download_from_s3(s3_client, bucket: str, key: str) -> bytes:
    response = s3_client.get_object(Bucket=bucket, Key=key)
    return response["Body"].read()
