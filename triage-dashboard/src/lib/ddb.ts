import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

// Credentials resolution is intentionally implicit. The SDK's default
// provider chain handles all our deployment targets:
//   1. Env vars (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)  ← Vercel/CI
//   2. Shared config (AWS_PROFILE → ~/.aws/credentials)      ← local dev
//   3. ECS / EC2 / Lambda role                                ← AWS-hosted
// Same code runs everywhere; just supply the right env at deploy time.
const client = new DynamoDBClient({
  region: process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION,
});

export const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLES = {
  Appeals: "Appeals",
  AppealDecisions: "AppealDecisions",
  AppealDocuments: "AppealDocuments",
  LedgerEntries: "LedgerEntries",
  PriorityList: "PriorityList",
  ResourceLedger: "ResourceLedger",
} as const;

export const RESOURCE_TYPE = "n95_masks";
