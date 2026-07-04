// Auth: intentionally omitted for demo — production would use NextAuth/JWT middleware here.
import { NextResponse } from "next/server";
import {
  DeleteCommand,
  GetCommand,
  ScanCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES, RESOURCE_TYPE } from "@/lib/ddb";
import { sendAppealSubmission, type Priority } from "@/lib/sqs";

interface DecisionPayload {
  case_ref_id: string;
  action: "approve" | "reject" | "escalate" | "return";
  reason: string;
  final_amount?: number;
}

type TransactItem = NonNullable<
  ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
>[number];

// DynamoDB caps TransactWriteItems at 100. Each re-queued case consumes 2 items
// (Appeal update + AppealDecision delete); plus 3 fixed items (current Appeal,
// current AppealDecision, ResourceLedger).
const MAX_TXN_ITEMS = 100;
const FIXED_TXN_ITEMS = 3;
const MAX_REQUEUE_CASES = Math.floor((MAX_TXN_ITEMS - FIXED_TXN_ITEMS) / 2);

interface RequeueCandidate {
  case_ref_id: string;
  priority_tier: Priority;
  ai_allocated_amount: number;
}

async function clearLedgerEntryFor(caseRefId: string): Promise<void> {
  // LedgerEntries is keyed solely by case_ref_id (HASH only, no sort key), so
  // there is at most one row per case. The AI processor uses this row as an
  // idempotency marker (e.g. entry_type="reserve"); leaving it in place makes
  // the consumer log "Reserve already recorded — skipping" and drop the
  // re-queued SQS message.
  await ddb.send(
    new DeleteCommand({
      TableName: TABLES.LedgerEntries,
      Key: { case_ref_id: caseRefId },
    })
  );
}

async function findRequeueCandidates(
  excludeCaseRefId: string
): Promise<RequeueCandidate[]> {
  // All non-final cases (everything except approved/rejected). The AI-allocated
  // amount lives on AppealDecisions, so we have to join in-memory.
  const appealsRes = await ddb.send(
    new ScanCommand({
      TableName: TABLES.Appeals,
      FilterExpression: "#s <> :approved AND #s <> :rejected",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: { ":approved": "approved", ":rejected": "rejected" },
      ProjectionExpression: "case_ref_id, priority_tier",
    })
  );
  const candidates: RequeueCandidate[] = [];
  for (const item of appealsRes.Items ?? []) {
    const refId = item.case_ref_id as string;
    if (refId === excludeCaseRefId) continue;
    const priority = item.priority_tier as Priority;
    const decisionRes = await ddb.send(
      new GetCommand({
        TableName: TABLES.AppealDecisions,
        Key: { case_ref_id: refId },
        ProjectionExpression: "ai_allocated_amount",
      })
    );
    const allocated = (decisionRes.Item?.ai_allocated_amount as number | undefined) ?? 0;
    if (allocated > 0) {
      candidates.push({ case_ref_id: refId, priority_tier: priority, ai_allocated_amount: allocated });
    }
  }
  return candidates;
}

export async function POST(req: Request) {
  let body: DecisionPayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { case_ref_id, action, reason, final_amount } = body;

  if (!case_ref_id || !action) {
    return NextResponse.json({ error: "case_ref_id and action are required" }, { status: 400 });
  }

  const statusMap: Record<string, string> = {
    approve: "approved",
    reject: "rejected",
    escalate: "escalated",
    return: "in-review",
  };

  // Look up existing AI decision (reservation amount) and the resource ledger
  // (cap enforcement). Both are required for approve and reject to reconcile
  // the ledger; we read them up-front for all actions to keep the logic flat.
  let aiAllocated = 0;
  let availableStock = 0;
  let reservedStock = 0;
  if (action === "approve" || action === "reject") {
    try {
      const [decisionRes, ledgerRes] = await Promise.all([
        ddb.send(
          new GetCommand({
            TableName: TABLES.AppealDecisions,
            Key: { case_ref_id },
            ProjectionExpression: "ai_allocated_amount",
          })
        ),
        ddb.send(
          new GetCommand({
            TableName: TABLES.ResourceLedger,
            Key: { resource_type: RESOURCE_TYPE },
            ProjectionExpression: "total_available_stock, reserved_stock",
          })
        ),
      ]);
      aiAllocated = (decisionRes.Item?.ai_allocated_amount as number | undefined) ?? 0;
      availableStock = (ledgerRes.Item?.total_available_stock as number | undefined) ?? 0;
      reservedStock = (ledgerRes.Item?.reserved_stock as number | undefined) ?? 0;
    } catch (err) {
      console.error("Failed to read AppealDecision/ResourceLedger:", err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to read decision/ledger" },
        { status: 500 }
      );
    }
  }

  // Cap: officers cannot approve more than available + reserved (i.e. all
  // non-approved stock). Reserved that exceeds AI's allocation for this case
  // must be reclaimed from other in-flight cases — see re-queue below.
  if (action === "approve") {
    const finalAmount = final_amount ?? 0;
    const cap = availableStock + reservedStock;
    if (finalAmount > cap) {
      return NextResponse.json(
        {
          error: `Approval of ${finalAmount} exceeds the maximum approvable amount (${cap} = ${availableStock} available + ${reservedStock} reserved).`,
        },
        { status: 400 }
      );
    }
  }

  const appealUpdate: TransactItem = action === "escalate"
    ? {
        Update: {
          TableName: TABLES.Appeals,
          Key: { case_ref_id },
          UpdateExpression: "SET #s = :status, workflow_stage = :ws",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: { ":status": statusMap[action], ":ws": "approving_officer" },
        },
      }
    : {
        Update: {
          TableName: TABLES.Appeals,
          Key: { case_ref_id },
          UpdateExpression: "SET #s = :status",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: { ":status": statusMap[action] },
        },
      };

  const transactItems: TransactItem[] = [
    appealUpdate,
    {
      Update: {
        TableName: TABLES.AppealDecisions,
        Key: { case_ref_id },
        UpdateExpression:
          "SET reviewer_decision = :rd, reviewer_notes = :notes, decided_at = if_not_exists(decided_at, :now)" +
          (final_amount != null ? ", final_amount = :fa" : ""),
        ExpressionAttributeValues: {
          ":rd": action === "return" ? null : action,
          ":notes": reason,
          ":now": new Date().toISOString(),
          ...(final_amount != null ? { ":fa": final_amount } : {}),
        },
      },
    },
  ];

  // Over-approval re-queue: when officer approves more than AI allocated, the
  // excess eats into other in-flight cases' reservations. Those cases must be
  // re-analysed against the shrunken pool, so we release their reservations,
  // delete their AppealDecisions, reset them to the start of the workflow,
  // and push them back onto the appropriate SQS queue (high/normal).
  let requeueCandidates: RequeueCandidate[] = [];
  if (action === "approve") {
    const finalAmount = final_amount ?? 0;
    if (finalAmount > aiAllocated) {
      try {
        requeueCandidates = await findRequeueCandidates(case_ref_id);
      } catch (err) {
        console.error("Failed to scan re-queue candidates:", err);
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Failed to scan re-queue candidates" },
          { status: 500 }
        );
      }
      if (requeueCandidates.length > MAX_REQUEUE_CASES) {
        return NextResponse.json(
          {
            error: `Over-approval would re-queue ${requeueCandidates.length} cases, exceeding the per-transaction limit of ${MAX_REQUEUE_CASES}. Reduce the approval amount or process re-queues in batches.`,
          },
          { status: 409 }
        );
      }
      for (const c of requeueCandidates) {
        transactItems.push({
          Update: {
            TableName: TABLES.Appeals,
            Key: { case_ref_id: c.case_ref_id },
            UpdateExpression: "SET #s = :status, workflow_stage = :ws",
            ExpressionAttributeNames: { "#s": "status" },
            ExpressionAttributeValues: { ":status": "submitted", ":ws": "reviewing_officer" },
          },
        });
        transactItems.push({
          Delete: {
            TableName: TABLES.AppealDecisions,
            Key: { case_ref_id: c.case_ref_id },
          },
        });
      }
    }
  }

  // Ledger reconciliation:
  //   approve (no over-approval): reserved -= ai_allocated;  available += (ai_allocated - final)
  //   approve (over-approval):    reserved -= (ai_allocated + sum_rq); available += (ai_allocated - final + sum_rq)
  //     — releases this case's reservation, releases every re-queued case's reservation,
  //       then debits the final amount from the pooled total.
  //   reject : reserved -= ai_allocated;  available += ai_allocated
  // Conditions guarantee the ledger never goes negative even under racy reads.
  if (action === "approve") {
    const finalAmount = final_amount ?? 0;
    const sumRequeue = requeueCandidates.reduce((s, c) => s + c.ai_allocated_amount, 0);
    const reservedDelta = aiAllocated + sumRequeue;
    const availableDelta = aiAllocated - finalAmount + sumRequeue;
    const values: Record<string, number> = {
      ":reservedDelta": reservedDelta,
      ":availableDelta": availableDelta,
    };
    const conditions: string[] = ["reserved_stock >= :reservedDelta"];
    if (availableDelta < 0) {
      values[":need"] = -availableDelta;
      conditions.push("total_available_stock >= :need");
    }
    transactItems.push({
      Update: {
        TableName: TABLES.ResourceLedger,
        Key: { resource_type: RESOURCE_TYPE },
        UpdateExpression:
          "SET total_available_stock = total_available_stock + :availableDelta, reserved_stock = reserved_stock - :reservedDelta",
        ConditionExpression: conditions.join(" AND "),
        ExpressionAttributeValues: values,
      },
    });
  } else if (action === "reject") {
    transactItems.push({
      Update: {
        TableName: TABLES.ResourceLedger,
        Key: { resource_type: RESOURCE_TYPE },
        UpdateExpression:
          "SET total_available_stock = total_available_stock + :ai, reserved_stock = reserved_stock - :ai",
        ConditionExpression: "reserved_stock >= :ai",
        ExpressionAttributeValues: { ":ai": aiAllocated },
      },
    });
  }

  try {
    await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));
  } catch (err) {
    console.error("Decision persistence failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "DDB transaction failed" },
      { status: 500 }
    );
  }

  // Per-case re-queue cleanup: independently wipe LedgerEntries (so the AI
  // consumer's "reserve already recorded" idempotency check doesn't drop the
  // message) AND publish to SQS. The two steps are intentionally decoupled —
  // a failure in one must not skip the other, since both are required for the
  // AI to actually re-process the case.
  const requeueErrors: string[] = [];
  await Promise.all(
    requeueCandidates.map(async (c) => {
      const wipe = clearLedgerEntryFor(c.case_ref_id).then(
        () => undefined,
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : "unknown error";
          console.error(`[decisions] LedgerEntries wipe FAILED for ${c.case_ref_id}:`, err);
          requeueErrors.push(`${c.case_ref_id} (ledger wipe): ${msg}`);
        }
      );
      const send = sendAppealSubmission(c.case_ref_id, c.priority_tier).then(
        () => undefined,
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : "unknown error";
          console.error(`[decisions] SQS re-queue FAILED for ${c.case_ref_id}:`, err);
          requeueErrors.push(`${c.case_ref_id} (sqs): ${msg}`);
        }
      );
      await Promise.all([wipe, send]);
    })
  );

  return NextResponse.json({
    ok: true,
    case_ref_id,
    action,
    requeued: requeueCandidates.map((c) => c.case_ref_id),
    ...(requeueErrors.length ? { requeue_errors: requeueErrors } : {}),
  });
}
