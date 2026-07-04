'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import type { CaseView, DashboardMetrics, ResourceLedgerRow } from '@/lib/cases';
import { computeDashboardMetrics } from '@/lib/cases';
import { type Role } from './RoleSwitcher';
import { HeroMetrics } from './HeroMetrics';
import { QueuePanel, type CaseLocalState } from './QueuePanel';
import { CopilotSidebar } from './CopilotSidebar';
import { QuickActionModal, type QuickActionType } from './QuickActionModal';

interface DashboardShellProps {
  cases: CaseView[];
  resource: ResourceLedgerRow;
  metrics: DashboardMetrics;
  role: Role;
}

type VolumeAdjustments = Record<string, number>;

function applyLocalStates(cases: CaseView[], localStates: CaseLocalState, volumeAdj: VolumeAdjustments): CaseView[] {
  return cases.map((c) => {
    const ls = localStates[c.appeal.case_ref_id];
    const adjVol = volumeAdj[c.appeal.case_ref_id];
    let updated = c;

    if (adjVol != null) {
      updated = { ...updated, appeal: { ...updated.appeal, requested_quantity: adjVol } };
    }
    if (!ls?.status) return updated;

    const statusMap: Record<string, string> = { APPROVED: 'approved', REJECTED: 'rejected', RETURNED: 'in-review', ESCALATED: 'escalated' };
    return {
      ...updated,
      appeal: { ...updated.appeal, status: (statusMap[ls.status] ?? updated.appeal.status) as CaseView['appeal']['status'] },
      decision: updated.decision ? {
        ...updated.decision,
        reviewer_decision: ls.status === 'APPROVED' ? 'approve' : ls.status === 'REJECTED' ? 'reject' : updated.decision.reviewer_decision,
        final_amount: ls.status === 'APPROVED' ? (adjVol ?? updated.decision.final_amount) : updated.decision.final_amount,
      } : updated.decision,
    };
  });
}

type PersistResult = { ok: true } | { ok: false; error: string };

async function persistDecision(
  caseRefId: string,
  action: string,
  reason: string,
  finalAmount?: number
): Promise<PersistResult> {
  try {
    const res = await fetch('/api/decisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ case_ref_id: caseRefId, action, reason, final_amount: finalAmount }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: body.error ?? `Request failed (${res.status})` };
    }
    return { ok: true };
  } catch (err) {
    console.error('Failed to persist decision:', err);
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export function DashboardShell({ cases, resource, metrics: _initial, role }: DashboardShellProps) {
  const router = useRouter();
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [localStates, setLocalStates] = useState<CaseLocalState>({});
  const [volumeAdj, setVolumeAdj] = useState<VolumeAdjustments>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [modalAction, setModalAction] = useState<QuickActionType>('reject');
  const [modalCaseId, setModalCaseId] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const effectiveCases = useMemo(() => applyLocalStates(cases, localStates, volumeAdj), [cases, localStates, volumeAdj]);
  const metrics = useMemo(() => computeDashboardMetrics(effectiveCases, resource), [effectiveCases, resource]);
  const selectedCase = useMemo(() => cases.find((c) => c.appeal.case_ref_id === selectedCaseId) ?? null, [cases, selectedCaseId]);
  const modalCase = useMemo(() => cases.find((c) => c.appeal.case_ref_id === modalCaseId), [cases, modalCaseId]);
  const modalProposedAmount = useMemo(() => {
    if (modalAction !== 'approve' || !modalCase) return undefined;
    const adj = volumeAdj[modalCaseId];
    return adj ?? modalCase.decision?.ai_allocated_amount ?? modalCase.appeal.requested_quantity ?? 0;
  }, [modalAction, modalCase, modalCaseId, volumeAdj]);
  const approveCap = resource.total_available_stock + resource.reserved_stock;

  const openModal = useCallback((id: string, action: QuickActionType) => {
    setModalCaseId(id);
    setModalAction(action);
    setModalError(null);
    setModalSubmitting(false);
    setModalVisible(true);
  }, []);

  const handleApprove = useCallback((id: string) => openModal(id, 'approve'), [openModal]);
  const handleReject = useCallback((id: string) => openModal(id, 'reject'), [openModal]);

  // Escalate flows through a confirmation modal owned by DashboardShell, so the
  // QueuePanel and CopilotSidebar both surface the same confirm step. Clicking
  // Escalate opens the modal; the modal's Confirm button actually persists.
  const [escalateCaseId, setEscalateCaseId] = useState<string | null>(null);
  const [escalateSubmitting, setEscalateSubmitting] = useState(false);
  const handleEscalate = useCallback((id: string) => {
    setEscalateCaseId(id);
    setEscalateSubmitting(false);
  }, []);
  const confirmEscalate = useCallback(async () => {
    if (!escalateCaseId) return;
    const id = escalateCaseId;
    setEscalateSubmitting(true);
    setLocalStates((p) => ({ ...p, [id]: { status: 'ESCALATED', label: 'Escalated' } }));
    const result = await persistDecision(id, 'escalate', 'Escalated beyond authority limit');
    setEscalateSubmitting(false);
    if (!result.ok) {
      setLocalStates((p) => { const next = { ...p }; delete next[id]; return next; });
      setActionError(result.error);
      setEscalateCaseId(null);
      return;
    }
    setEscalateCaseId(null);
    router.refresh();
  }, [escalateCaseId, router]);

  const handleAdjustVolume = useCallback((id: string, vol: number) => { setVolumeAdj((p) => ({ ...p, [id]: vol })); }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (modalVisible) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      setSelectedCaseId(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalVisible]);

  const handleModalConfirm = useCallback(async (reason: string) => {
    const adj = volumeAdj[modalCaseId];
    const caseData = cases.find((c) => c.appeal.case_ref_id === modalCaseId);
    const finalAmt = modalAction === 'approve'
      ? (adj ?? caseData?.decision?.ai_allocated_amount ?? caseData?.appeal.requested_quantity ?? 0)
      : 0;

    // Cap check: officers cannot approve more than available + reserved. Block
    // here (defense-in-depth; the API also rejects 400) so the user sees the
    // error in the modal instead of having the click silently dropped.
    if (modalAction === 'approve' && finalAmt > approveCap) {
      setModalError(
        `Approval of ${finalAmt} exceeds the maximum approvable amount (${approveCap} = ${resource.total_available_stock} available + ${resource.reserved_stock} reserved).`
      );
      return;
    }

    setModalError(null);
    setModalSubmitting(true);
    const result = await persistDecision(modalCaseId, modalAction, reason, finalAmt);
    setModalSubmitting(false);

    if (!result.ok) {
      // Surface server-side rejection (e.g. live cap check failed due to
      // a concurrent ledger update) in the modal — don't commit local state.
      setModalError(result.error);
      return;
    }

    // Only commit optimistic local state AFTER the API confirms success, so a
    // rejected approval doesn't leave the UI showing a fake "Approved" badge.
    const status = modalAction === 'approve' ? 'APPROVED' : 'REJECTED';
    setLocalStates((p) => ({
      ...p,
      [modalCaseId]: { status, label: status === 'APPROVED' ? 'Approved' : 'Rejected' },
    }));
    setModalVisible(false);
    router.refresh();
  }, [modalAction, modalCaseId, cases, router, volumeAdj, approveCap, resource]);

  const handleModalCancel = useCallback(() => {
    if (modalSubmitting) return;
    setModalVisible(false);
    setModalError(null);
  }, [modalSubmitting]);

  return (
    <div className="flex flex-col min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] bg-slate-50">
      <HeroMetrics metrics={metrics} />

      {/* Workspace — 55% list / 45% detail on lg+, stacked below */}
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 px-4 sm:px-6 lg:px-8 pb-5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        <QueuePanel
          cases={cases}
          onSelectCase={setSelectedCaseId}
          selectedCaseId={selectedCaseId}
          localStates={localStates}
          role={role}
          onApprove={handleApprove}
          onReject={handleReject}
          onEscalate={handleEscalate}
        />
        <CopilotSidebar
          caseView={selectedCase}
          role={role}
          onApprove={handleApprove}
          onReject={handleReject}
          onEscalate={handleEscalate}
          onAdjustVolume={handleAdjustVolume}
          localState={localStates[selectedCaseId ?? '']}
          adjustedVolume={selectedCaseId ? volumeAdj[selectedCaseId] ?? null : null}
        />
      </div>

      {actionError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-md rounded-lg border border-red-300 bg-red-50 shadow-lg px-4 py-3 flex items-start gap-3">
          <div className="flex-1 text-sm text-red-700">{actionError}</div>
          <button
            onClick={() => setActionError(null)}
            className="text-red-600 hover:text-red-800 text-sm font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      <QuickActionModal
        visible={modalVisible}
        actionType={modalAction}
        caseRefId={modalCaseId}
        aiSuggestedRationale={modalCase?.decision?.ai_recommendation ?? ''}
        proposedAmount={modalProposedAmount}
        approveCap={modalAction === 'approve' ? approveCap : undefined}
        availableStock={modalAction === 'approve' ? resource.total_available_stock : undefined}
        reservedStock={modalAction === 'approve' ? resource.reserved_stock : undefined}
        submitting={modalSubmitting}
        errorMessage={modalError}
        onConfirm={handleModalConfirm}
        onCancel={handleModalCancel}
      />

      {escalateCaseId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => { if (!escalateSubmitting) setEscalateCaseId(null); }}
          />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-semibold text-slate-900">Escalate Case</h2>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm text-slate-600">
                Escalate <span className="font-semibold text-slate-900">{escalateCaseId}</span> beyond your authority limit? An approver will be notified to review this case.
              </p>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 rounded-b-xl">
              <button
                onClick={() => setEscalateCaseId(null)}
                disabled={escalateSubmitting}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={confirmEscalate}
                disabled={escalateSubmitting}
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#D97706' }}
              >
                {escalateSubmitting ? 'Escalating…' : 'Confirm Escalate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
