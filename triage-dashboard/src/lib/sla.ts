const SLA_HOURS = 24; // 24 hours for demo

export function computeDeadline(submittedAt: string): Date {
  return new Date(new Date(submittedAt).getTime() + SLA_HOURS * 3600_000);
}

export function hoursRemaining(submittedAt: string): number {
  const deadline = new Date(submittedAt).getTime() + SLA_HOURS * 3600_000;
  return Math.max(0, (deadline - Date.now()) / 3600_000);
}

export type SLAUrgency = "critical" | "high" | "medium" | "low";

export function slaUrgency(submittedAt: string): SLAUrgency {
  const hrs = hoursRemaining(submittedAt);
  if (hrs < 3) return "critical";
  if (hrs < 12) return "high";
  if (hrs < 24) return "medium";
  return "low";
}
