import { DashboardShell } from '@/components/DashboardShell';
import { listCases, computeDashboardMetrics } from '@/lib/cases';
import { ROLE_TO_WORKFLOW_STAGE, type Role } from '@/lib/case-status';

export const dynamic = 'force-dynamic';

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role: roleParam } = await searchParams;
  const role: Role = roleParam === 'approver' ? 'approver' : 'reviewer';
  const { cases, resource } = await listCases({
    workflow_stage: ROLE_TO_WORKFLOW_STAGE[role],
    includeEscalated: role === 'reviewer',
  });
  const metrics = computeDashboardMetrics(cases, resource);
  return <DashboardShell cases={cases} resource={resource} metrics={metrics} role={role} />;
}
