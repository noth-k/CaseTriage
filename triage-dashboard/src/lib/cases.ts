import {
  BatchGetCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import { ddb, TABLES, RESOURCE_TYPE } from "./ddb";
import type { AppealStatus, WorkflowStage } from "./case-status";
import { hoursRemaining } from "./sla";

export type { AppealStatus, PriorityGroup, WorkflowStage } from "./case-status";
export { priorityToGroup } from "./case-status";

// =========================================================================
// Types — mirror DynamoDB tables 1:1
// =========================================================================

export interface Appeal {
  case_ref_id: string;
  uen: string;
  entity_name: string;
  contracted_agency?: string;
  num_employees: number;
  priority_tier: "high" | "normal";
  reason_for_appeal: string;
  status: AppealStatus;
  workflow_stage: WorkflowStage;
  submitted_at: string;
  ssic: string;
  ssic_description: string;
  requested_quantity: number;
}

export interface AppealDecision {
  case_ref_id: string;
  ai_reasoning: string;
  ai_allocated_amount: number;
  ai_confidence: number;
  ai_recommendation: string;
  ai_summary?: string;
  ai_escalate?: boolean;
  ai_escalate_reason?: string;
  reviewer_decision?: "approve" | "reject" | "escalate" | null;
  reviewer_notes?: string;
  final_amount?: number;
  decided_at: string;
}

export interface AppealDocument {
  case_ref_id: string;
  document_id: string;
  document_type: string;
  s3_bucket: string;
  s3_key: string;
  uploaded_at: string;
}

export interface LedgerEntry {
  case_ref_id: string;
  entry_id: string;
  entry_type: string;
  amount?: number;
  timestamp: string;
}

export interface ResourceLedgerRow {
  resource_type: string;
  total_stock: number;
  total_available_stock: number;
  reserved_stock: number;
}

export interface CaseView {
  appeal: Appeal;
  decision?: AppealDecision;
  documents: AppealDocument[];
  ledger: LedgerEntry[];
  resource: ResourceLedgerRow;
}


// =========================================================================
// DynamoDB queries (one helper per table)
// =========================================================================

async function scanAppeals(filter?: { workflow_stage: WorkflowStage; includeEscalated?: boolean }): Promise<Appeal[]> {
  const stage = filter?.workflow_stage;
  const includeEscalated = filter?.includeEscalated;
  let command: ScanCommand;
  if (!stage) {
    command = new ScanCommand({ TableName: TABLES.Appeals });
  } else if (includeEscalated) {
    // Reviewer queue: own stage + any escalated case (so reviewers see cases they sent up, read-only).
    command = new ScanCommand({
      TableName: TABLES.Appeals,
      FilterExpression: "#ws = :ws OR #s = :esc",
      ExpressionAttributeNames: { "#ws": "workflow_stage", "#s": "status" },
      ExpressionAttributeValues: { ":ws": stage, ":esc": "escalated" },
    });
  } else {
    command = new ScanCommand({
      TableName: TABLES.Appeals,
      FilterExpression: "#ws = :ws",
      ExpressionAttributeNames: { "#ws": "workflow_stage" },
      ExpressionAttributeValues: { ":ws": stage },
    });
  }
  const out = await ddb.send(command);
  return (out.Items ?? []) as Appeal[];
}

async function getAppeal(case_ref_id: string): Promise<Appeal | undefined> {
  const out = await ddb.send(
    new GetCommand({ TableName: TABLES.Appeals, Key: { case_ref_id } })
  );
  return out.Item as Appeal | undefined;
}

async function getDecision(case_ref_id: string): Promise<AppealDecision | undefined> {
  const out = await ddb.send(
    new GetCommand({ TableName: TABLES.AppealDecisions, Key: { case_ref_id } })
  );
  return out.Item as AppealDecision | undefined;
}

async function getDocuments(case_ref_id: string): Promise<AppealDocument[]> {
  const out = await ddb.send(
    new QueryCommand({
      TableName: TABLES.AppealDocuments,
      KeyConditionExpression: "case_ref_id = :id",
      ExpressionAttributeValues: { ":id": case_ref_id },
    })
  );
  return (out.Items ?? []) as AppealDocument[];
}

async function getLedger(case_ref_id: string): Promise<LedgerEntry[]> {
  const out = await ddb.send(
    new QueryCommand({
      TableName: TABLES.LedgerEntries,
      KeyConditionExpression: "case_ref_id = :id",
      ExpressionAttributeValues: { ":id": case_ref_id },
    })
  );
  const items = (out.Items ?? []) as LedgerEntry[];
  return items.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export async function putAppeal(appeal: Appeal): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLES.Appeals,
      Item: appeal,
      ConditionExpression: "attribute_not_exists(case_ref_id)",
    })
  );
}

async function getResourceLedger(): Promise<ResourceLedgerRow> {
  const out = await ddb.send(
    new GetCommand({
      TableName: TABLES.ResourceLedger,
      Key: { resource_type: RESOURCE_TYPE },
    })
  );
  return (out.Item as ResourceLedgerRow | undefined) ?? {
    resource_type: RESOURCE_TYPE,
    total_stock: 0,
    total_available_stock: 0,
    reserved_stock: 0,
  };
}

// =========================================================================
// View aggregators — pages call these
// =========================================================================

async function batchGetDecisions(caseRefIds: string[]): Promise<Map<string, AppealDecision>> {
  if (caseRefIds.length === 0) return new Map();

  // BatchGetItem supports up to 100 keys per call. Chunk if needed.
  const CHUNK_SIZE = 100;
  const map = new Map<string, AppealDecision>();

  for (let i = 0; i < caseRefIds.length; i += CHUNK_SIZE) {
    const chunk = caseRefIds.slice(i, i + CHUNK_SIZE);
    const out = await ddb.send(
      new BatchGetCommand({
        RequestItems: {
          [TABLES.AppealDecisions]: {
            Keys: chunk.map((id) => ({ case_ref_id: id })),
          },
        },
      })
    );
    for (const item of out.Responses?.[TABLES.AppealDecisions] ?? []) {
      const d = item as AppealDecision;
      map.set(d.case_ref_id, d);
    }
  }
  return map;
}

export async function listCases(filter?: { workflow_stage: WorkflowStage; includeEscalated?: boolean }): Promise<{ cases: CaseView[]; resource: ResourceLedgerRow }> {
  const [appeals, resource] = await Promise.all([
    scanAppeals(filter),
    getResourceLedger(),
  ]);

  // Fetch all decisions in one BatchGetItem call instead of N individual GetItem calls.
  const decisionsMap = await batchGetDecisions(appeals.map((a) => a.case_ref_id));

  const cases = appeals.map((appeal) => ({
    appeal,
    decision: decisionsMap.get(appeal.case_ref_id),
    documents: [],
    ledger: [],
    resource,
  }));
  return { cases, resource };
}

export async function getCaseView(case_ref_id: string): Promise<CaseView | undefined> {
  const appeal = await getAppeal(case_ref_id);
  if (!appeal) return undefined;

  const [decision, documents, ledger, resource] = await Promise.all([
    getDecision(case_ref_id),
    getDocuments(case_ref_id),
    getLedger(case_ref_id),
    getResourceLedger(),
  ]);

  return {
    appeal,
    decision,
    documents,
    ledger,
    resource,
  };
}

// =========================================================================
// Dashboard metrics — computed from real data
// =========================================================================

export interface DashboardMetrics {
  totalCases: number;
  totalActive: number;
  totalHandled: number;
  pendingAiReview: number;
  escalated: number;
  resolvedToday: number;
  autoClassified: number;
  autoClassifiedPercent: number;
  avgConfidence: number;
  flaggedForReview: number;
  slaAtRisk: number;
  criticalDeadlines: number;
  slaUnder1h: number;
  sla1to3h: number;
  sla3to6h: number;
  sla6to12h: number;
  inflowToday: number;
  quotaTotalStock: number;
  quotaApprovedUnits: number;
  quotaReservedUnits: number;
  quotaRemainingUnits: number;
  quotaAllocatedPercent: number;
}

export function computeDashboardMetrics(cases: CaseView[], resource: ResourceLedgerRow): DashboardMetrics {
  const today = new Date().toISOString().slice(0, 10);
  const totalCases = cases.length;

  const activeCases = cases.filter(
    (c) => !["approved", "rejected"].includes(c.appeal.status)
  );
  const totalActive = activeCases.length;
  const totalHandled = cases.filter(
    (c) => ["approved", "rejected"].includes(c.appeal.status)
  ).length;

  const pendingAiReview = cases.filter(
    (c) => c.appeal.status === "submitted" && !c.decision
  ).length;

  const escalated = cases.filter(
    (c) => c.appeal.status === "escalated"
  ).length;

  const resolvedToday = cases.filter(
    (c) =>
      ["approved", "rejected"].includes(c.appeal.status) &&
      c.decision?.decided_at?.slice(0, 10) === today
  ).length;

  const withDecisions = cases.filter((c) => c.decision != null);
  const autoClassified = withDecisions.length;
  const autoClassifiedPercent =
    totalCases > 0 ? Math.round((autoClassified / totalCases) * 100) : 0;

  const validConfidences = withDecisions
    .map((c) => c.decision!.ai_confidence)
    .filter((v) => typeof v === 'number' && !isNaN(v));
  const rawAvg = validConfidences.length > 0
    ? validConfidences.reduce((sum, v) => sum + v, 0) / validConfidences.length
    : 0;
  const avgConfidence = !isFinite(rawAvg) ? 0 : rawAvg <= 1 ? Math.round(rawAvg * 100) : Math.round(rawAvg);

  const flaggedForReview = cases.filter(
    (c) => c.appeal.status === "ai-flagged"
  ).length;

  // SLA breakdown
  const slaAtRisk = activeCases.filter(
    (c) => hoursRemaining(c.appeal.submitted_at) < 12
  ).length;
  const criticalDeadlines = activeCases.filter(
    (c) => hoursRemaining(c.appeal.submitted_at) < 3
  ).length;
  const slaUnder1h = activeCases.filter(
    (c) => hoursRemaining(c.appeal.submitted_at) < 1
  ).length;
  const sla1to3h = activeCases.filter(
    (c) => {
      const h = hoursRemaining(c.appeal.submitted_at);
      return h >= 1 && h < 3;
    }
  ).length;
  const sla3to6h = activeCases.filter(
    (c) => {
      const h = hoursRemaining(c.appeal.submitted_at);
      return h >= 3 && h < 6;
    }
  ).length;
  const sla6to12h = activeCases.filter(
    (c) => {
      const h = hoursRemaining(c.appeal.submitted_at);
      return h >= 6 && h < 12;
    }
  ).length;

  const inflowToday = cases.filter(
    (c) => c.appeal.submitted_at.slice(0, 10) === today
  ).length;

  // Quota: source of truth is the resource_ledger row.
  // Three buckets partition total_stock: approved + reserved + available.
  //   reserved = reserved_stock (held for in-flight cases)
  //   remaining = total_available_stock (truly free)
  //   approved = total_stock - total_available_stock - reserved_stock (derived)
  const quotaTotalStock = resource.total_stock;
  const quotaReservedUnits = resource.reserved_stock;
  const quotaRemainingUnits = resource.total_available_stock;
  const quotaApprovedUnits = Math.max(0, quotaTotalStock - resource.total_available_stock - resource.reserved_stock);
  const quotaAllocatedPercent = quotaTotalStock > 0
    ? Math.round((quotaApprovedUnits / quotaTotalStock) * 100)
    : 0;

  return {
    totalCases,
    totalActive,
    totalHandled,
    pendingAiReview,
    escalated,
    resolvedToday,
    autoClassified,
    autoClassifiedPercent,
    avgConfidence,
    flaggedForReview,
    slaAtRisk,
    criticalDeadlines,
    slaUnder1h,
    sla1to3h,
    sla3to6h,
    sla6to12h,
    inflowToday,
    quotaTotalStock,
    quotaApprovedUnits,
    quotaReservedUnits,
    quotaRemainingUnits,
    quotaAllocatedPercent,
  };
}

// =========================================================================
// Mappers — DDB shape → component prop shape
// =========================================================================

export function detailVariant(view: CaseView): "approve" | "reject" | "escalate" | "review" {
  return view.decision?.reviewer_decision ?? "review";
}

export type TimelineEventType =
  | "submission"
  | "ai"
  | "officer"
  | "agency"
  | "decision";

export interface TimelineEvent {
  type: TimelineEventType;
  description: string;
  detail?: string;
  timestamp: string;
  status: "completed" | "active" | "upcoming";
}

const REVIEWER_VERB: Record<NonNullable<AppealDecision["reviewer_decision"]>, string> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated to agency",
};

export function buildTimeline(view: CaseView): TimelineEvent[] {
  const { appeal, decision } = view;
  const events: TimelineEvent[] = [
    {
      type: "submission",
      description: "Appeal submitted via ApplySG",
      detail: `${appeal.entity_name} · ${appeal.requested_quantity} boxes requested`,
      timestamp: appeal.submitted_at,
      status: "completed",
    },
  ];

  if (!decision) {
    events.push({
      type: "ai",
      description: "Awaiting AI Pre-Assessment",
      timestamp: "",
      status: "active",
    });
    return events;
  }

  events.push({
    type: "ai",
    description: "AI Pre-Assessment completed",
    detail: `Confidence ${decision.ai_confidence}% · Recommended: ${decision.ai_recommendation} (${decision.ai_allocated_amount} boxes)`,
    timestamp: decision.decided_at,
    status: "completed",
  });

  if (!decision.reviewer_decision) {
    events.push({
      type: "officer",
      description: "Awaiting officer review",
      timestamp: "",
      status: "active",
    });
    return events;
  }

  events.push({
    type: "officer",
    description: `Officer ${REVIEWER_VERB[decision.reviewer_decision]} the appeal`,
    detail: decision.reviewer_notes || undefined,
    timestamp: decision.decided_at,
    status: "completed",
  });

  return events;
}
