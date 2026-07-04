# triage-appeal-bot

Python Lambda function that adjudicates resource allocation appeals for CaseTriage using Claude on Amazon Bedrock.

## What it does

Triggered by SQS messages (one per appeal submission), the function:

1. Fetches the appeal record from DynamoDB (`Appeals` table).
2. Downloads supporting PDFs from S3 and extracts text with `pdfplumber`.
3. Fetches government policy documents from `s3://<bucket>/policies/`.
4. Reads the current resource ledger (`ResourceLedger` table).
5. Queries past decisions for the same business UEN via a GSI.
6. Calls Bedrock Claude using forced tool use — structured output only.
7. Writes the decision to `AppealDecisions`.
8. Atomically reserves the allocated stock via a DynamoDB transaction.

## Architecture

```
SQS (high / normal queue)
    └── Lambda (this service)
            ├── DynamoDB (Appeals, AppealDecisions, AppealDocuments,
            │            ResourceLedger, LedgerEntries)
            ├── S3 (documents/<case_ref_id>/, policies/)
            └── Bedrock (Claude — Converse API, forced tool use)
```

## Prerequisites

- Python 3.12
- AWS credentials with access to DynamoDB, S3, Bedrock, and SQS.
- Bedrock model access enabled in your region for the model ID in `.env`.

## Local setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in S3_BUCKET, AWS_REGION, BEDROCK_MODEL_ID
```

## Seed test data

```bash
python seed.py
```

Inserts sample appeals, a PriorityList row, and a ResourceLedger row for
`n95_masks` with `total_stock = 100,000`.

## Run adjudication locally (CLI mode)

```bash
python adjudicate.py CASE-STRONG-001
```

## Deploy as Lambda

Build and push the Docker image, then deploy via CloudFormation:

```bash
# from repo root
aws ecr get-login-password --region ap-southeast-1 \
  | docker login --username AWS --password-stdin \
    <account_id>.dkr.ecr.ap-southeast-1.amazonaws.com

docker build -t triage-appeal-bot ./triage-appeal-bot
docker tag triage-appeal-bot:latest \
  <account_id>.dkr.ecr.ap-southeast-1.amazonaws.com/triage-appeal-bot:latest
docker push <account_id>.dkr.ecr.ap-southeast-1.amazonaws.com/triage-appeal-bot:latest

aws cloudformation deploy \
  --template-file infra/template.yaml \
  --stack-name casetriage \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides \
    LambdaImageUri=<account_id>.dkr.ecr.ap-southeast-1.amazonaws.com/triage-appeal-bot:latest
```

## Project layout

```
triage-appeal-bot/
├── adjudicate.py        # CLI entry point
├── lambda_handler.py    # Lambda handler (SQS trigger)
├── seed.py              # Insert test data
├── constants.py         # Table names + resource type constant
├── models/              # Pydantic models (one per DDB table)
├── repositories/        # DynamoDB / S3 access — one module per table
└── services/
    ├── adjudicator.py   # Orchestrates the full adjudication run
    ├── bedrock_client.py
    └── pdf_extractor.py
```

## Known limitations

- Resource type is fixed to `n95_masks`. Add a `resource_type` field on `Appeal` to support multiple resources concurrently.
- Document text is sent verbatim — no summarisation for very long PDFs.
