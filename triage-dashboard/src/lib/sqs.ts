import { randomUUID } from "node:crypto";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const sqs = new SQSClient({
  region: process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION,
});

export type Priority = "high" | "normal";

// All appeal submissions go to a single FIFO queue (appeals-adjudicate.fifo).
// priority_tier is still preserved on the Appeal record for UI / metrics, it
// just no longer drives queue routing.
function appealsQueueUrl(): string {
  const url = process.env.SQS_APPEALS_URL;
  if (!url) {
    throw new Error("Missing SQS queue URL. Set SQS_APPEALS_URL.");
  }
  return url;
}

// FIFO queues require MessageGroupId (ordering scope) and MessageDeduplicationId
// (dedup token, 5-minute window).
//   - Group: single "appeals" group → strict serial processing, matches the
//     concurrency=1 intent on the consumer side.
//   - DedupId: a fresh UUID per call so a re-queued case (same case_ref_id) is
//     NOT swallowed by the dedup window. The SDK's automatic retries within a
//     single send still reuse the same ID, preserving idempotency for network
//     glitches.
const MESSAGE_GROUP_ID = "appeals";

export async function sendAppealSubmission(
  case_ref_id: string,
  _priority?: Priority
): Promise<string> {
  const out = await sqs.send(
    new SendMessageCommand({
      QueueUrl: appealsQueueUrl(),
      MessageBody: JSON.stringify({ case_ref_id }),
      MessageGroupId: MESSAGE_GROUP_ID,
      MessageDeduplicationId: randomUUID(),
    })
  );
  if (!out.MessageId) throw new Error("SQS SendMessage returned no MessageId");
  return out.MessageId;
}
