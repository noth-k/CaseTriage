export type AppealStatus =
  | "submitted"
  | "in-review"
  | "escalated"
  | "approved"
  | "rejected"
  | "ai-flagged";

export type WorkflowStage = "reviewing_officer" | "approving_officer";

export type Role = "reviewer" | "approver";

export const ROLE_TO_WORKFLOW_STAGE: Record<Role, WorkflowStage> = {
  reviewer: "reviewing_officer",
  approver: "approving_officer",
};

export type PriorityGroup = "A" | "B" | "C";

export type StatusTone = "neutral" | "amber" | "red" | "green" | "purple";

export const STATUS_META: Record<AppealStatus, { label: string; tone: StatusTone; showSparkle?: boolean }> = {
  "submitted": { label: "Submitted", tone: "neutral" },
  "in-review": { label: "In Review", tone: "amber" },
  "escalated": { label: "Escalated", tone: "red" },
  "approved": { label: "Approved", tone: "green" },
  "rejected": { label: "Rejected", tone: "red" },
  "ai-flagged": { label: "AI Flagged", tone: "purple", showSparkle: true },
};

export function statusLabel(status: AppealStatus): string {
  return STATUS_META[status]?.label ?? status;
}

export const STATUS_TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "border border-[--border-strong] bg-white text-[--text-secondary]",
  amber: "bg-[--warning-amber-light] text-[--warning-amber]",
  red: "bg-[--danger-red-light] text-[--danger-red]",
  green: "bg-[--success-green-light] text-[--success-green]",
  purple: "bg-[--ai-purple-light] text-[--ai-purple]",
};

export const PRIORITY_TONE_CLASSES: Record<PriorityGroup, string> = {
  A: "bg-[--teal-light] text-[--teal]",
  B: "bg-[--primary-blue-light] text-[--primary-blue]",
  C: "border border-[--border-color] bg-white text-[--text-secondary]",
};

export function priorityToGroup(tier: "high" | "normal"): PriorityGroup {
  return tier === "high" ? "A" : "B";
}

export type FilterKey = "all" | "pending" | "escalated" | "approved" | "rejected";

export interface FilterGroup {
  key: FilterKey;
  label: string;
  statuses: AppealStatus[] | "all";
}

export const FILTER_GROUPS: readonly FilterGroup[] = [
  { key: "all", label: "All", statuses: "all" },
  { key: "pending", label: "Pending Review", statuses: ["in-review", "submitted"] },
  { key: "escalated", label: "Escalated", statuses: ["escalated"] },
  { key: "approved", label: "Approved", statuses: ["approved"] },
  { key: "rejected", label: "Rejected", statuses: ["rejected"] },
];

export function matchesFilter(status: AppealStatus, key: FilterKey): boolean {
  const group = FILTER_GROUPS.find((g) => g.key === key);
  if (!group || group.statuses === "all") return true;
  return group.statuses.includes(status);
}
