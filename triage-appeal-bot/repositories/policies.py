"""Policy file access from s3://<bucket>/policies/."""


def fetch_all_policies(s3_client, bucket: str) -> list[tuple[str, bytes]]:
    """List everything under policies/ and download each object.

    Returns [(s3_key, body_bytes), ...]. Caller decides how to extract text
    based on file extension (PDF vs markdown/text).
    """
    paginator = s3_client.get_paginator("list_objects_v2")
    results: list[tuple[str, bytes]] = []
    for page in paginator.paginate(Bucket=bucket, Prefix="policies/"):
        for obj in page.get("Contents", []):
            key = obj["Key"]
            if key.endswith("/"):
                continue
            body = s3_client.get_object(Bucket=bucket, Key=key)["Body"].read()
            results.append((key, body))
    return results
