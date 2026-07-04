'use client';

import { Sparkles, CheckCircle, XCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { CaseView } from '@/lib/cases';
import type { Role } from './RoleSwitcher';

interface CopilotSidebarProps {
  caseView: CaseView | null;
  role: Role;
  onApprove: (caseRefId: string) => void;
  onReject: (caseRefId: string) => void;
  onEscalate?: (caseRefId: string) => void;
  onAdjustVolume?: (caseRefId: string, volume: number) => void;
  localState?: { status?: string; label?: string };
  adjustedVolume?: number | null;
}

function formatConfidence(raw: number): number {
  return raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
}

export function CopilotSidebar({ caseView, role, onApprove, onReject, onEscalate, onAdjustVolume, localState, adjustedVolume: adjustedVolumeProp }: CopilotSidebarProps) {
  if (!caseView) {
    return (
      <div className="w-full lg:w-[45%] lg:flex-shrink-0">
        <div className="bg-white rounded-xl border border-slate-200 p-8 h-full flex items-center justify-center shadow-sm">
          <div className="text-center">
            <Sparkles className="w-12 h-12 text-cyan-300 mx-auto mb-4" />
            <p className="text-sm text-slate-500 font-medium">Select a case to view details</p>
            <p className="text-xs text-slate-400 mt-1">Click any row in the queue</p>
          </div>
        </div>
      </div>
    );
  }

  const { appeal, decision, resource } = caseView;
  const aiOutcome = decision?.ai_escalate
    ? 'escalate'
    : decision?.ai_recommendation?.toLowerCase().includes('reject')
      ? 'reject'
      : decision
        ? 'approve'
        : null;
  const confidencePercent = decision ? formatConfidence(decision.ai_confidence) : 0;
  const finalized = localState?.status === 'APPROVED' || localState?.status === 'REJECTED' || appeal.status === 'approved' || appeal.status === 'rejected';
  const awaitingApprover = role === 'reviewer' && (localState?.status === 'ESCALATED' || appeal.status === 'escalated');
  const readOnly = finalized || awaitingApprover;
  const volume = finalized
    ? (decision?.final_amount ?? decision?.ai_allocated_amount ?? appeal.requested_quantity)
    : (adjustedVolumeProp ?? decision?.ai_allocated_amount ?? appeal.requested_quantity);

  return (
    <div className="w-full lg:w-[45%] lg:flex-shrink-0 flex flex-col gap-3 lg:overflow-y-auto">
      {/* Finalized Banner */}
      {finalized && (
        <div className="rounded-lg bg-slate-100 border border-slate-200 px-4 py-2.5 text-center">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Case Finalized – Read Only</span>
        </div>
      )}

      {/* Awaiting Approver Banner — escalated cases for reviewer role */}
      {awaitingApprover && !finalized && (
        <div className="rounded-lg bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Escalated – Awaiting Approver</span>
        </div>
      )}

      {/* Action Button Group — 4 actions with AI highlight */}
      <div className={`bg-white rounded-xl border border-slate-200 p-4 shadow-sm ${readOnly ? 'pointer-events-none opacity-40' : ''}`}>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Decision</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onApprove(appeal.case_ref_id)}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 hover:shadow-md active:scale-95 ${
              aiOutcome === 'approve' ? 'ring-2 ring-green-400 ring-offset-1' : ''
            }`}
            style={{ backgroundColor: '#16A34A' }}
          >
            <CheckCircle className="w-4 h-4" />
            Approve
            {aiOutcome === 'approve' && <span className="text-[9px] bg-green-700 px-1 rounded">AI</span>}
          </button>
          <button
            onClick={() => onReject(appeal.case_ref_id)}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 hover:shadow-md active:scale-95 ${
              aiOutcome === 'reject' ? 'ring-2 ring-red-400 ring-offset-1' : ''
            }`}
            style={{ backgroundColor: '#DC2626' }}
          >
            <XCircle className="w-4 h-4" />
            Reject
            {aiOutcome === 'reject' && <span className="text-[9px] bg-red-700 px-1 rounded">AI</span>}
          </button>
          {role !== 'approver' && (
            <button
              onClick={() => onEscalate?.(appeal.case_ref_id)}
              className={`col-span-2 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 hover:shadow-md active:scale-95 ${
                aiOutcome === 'escalate' ? 'ring-2 ring-amber-400 ring-offset-1' : ''
              }`}
              style={{ backgroundColor: '#D97706' }}
            >
              <AlertTriangle className="w-4 h-4" />
              Escalate
              {aiOutcome === 'escalate' && <span className="text-[9px] bg-amber-800 px-1 rounded">AI</span>}
            </button>
          )}
        </div>
      </div>

      {/* Case Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Case Summary</p>
        <div className="space-y-2.5">
          <div className="flex justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">Entity</span>
            <span className="text-xs font-medium text-slate-900 text-right max-w-[60%] truncate">{appeal.entity_name}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">UEN</span>
            <span className="text-xs font-medium text-slate-900">{appeal.uen}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">SSIC</span>
            <span className="text-xs font-medium text-slate-900">{appeal.ssic} – {appeal.ssic_description}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">Employees</span>
            <span className="text-xs font-medium text-slate-900">{appeal.num_employees}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-xs font-medium text-slate-500">Requested quantity (in pieces)</span>
            <span className="text-xs font-medium text-slate-900">{appeal.requested_quantity} x N95</span>
          </div>
          {appeal.contracted_agency && (
            <div className="flex justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Agency</span>
              <span className="text-xs font-medium text-slate-900">{appeal.contracted_agency}</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-1">Reason</p>
            <p className="text-xs font-medium text-slate-900 italic leading-relaxed whitespace-pre-line">&ldquo;{appeal.reason_for_appeal}&rdquo;</p>
          </div>
        </div>
      </div>

      {/* AI Recommendation */}
      <div className="rounded-xl border p-4 shadow-sm" style={{ backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' }}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-600" />
            <p className="text-xs font-semibold text-cyan-800 uppercase tracking-wider">AI Assessment</p>
          </div>
          {decision && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              confidencePercent >= 80 ? 'bg-green-100 text-green-700' : confidencePercent >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
            }`}>★ {confidencePercent}%</span>
          )}
        </div>
        {decision ? (
          <div className="space-y-3">
            <span className={`inline-block px-3 py-1 text-xs font-bold rounded-md ${
              decision.ai_escalate
                ? 'bg-yellow-100 text-yellow-800'
                : aiOutcome === 'reject'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-green-100 text-green-700'
            }`}>RECOMMEND TO {decision.ai_escalate ? 'ESCALATE' : aiOutcome?.toUpperCase()}</span>

            {decision.ai_summary && (
              <div>
                <p className="text-[10px] font-semibold text-cyan-800 uppercase tracking-wider mb-1">Summary</p>
                <p className="text-xs text-slate-700 leading-snug">{decision.ai_summary}</p>
              </div>
            )}

            {decision.ai_reasoning && (
              <div>
                <p className="text-[10px] font-semibold text-cyan-800 uppercase tracking-wider mb-1">Rationale</p>
                <div className="space-y-1">
                  {decision.ai_reasoning
                    .split('\n')
                    .map((l) => l.replace(/^[-*#\s]+/, '').replace(/\[§\d+\]\s*/g, '').trim())
                    .filter((l) => l.length > 0)
                    .map((line, i) => (
                      <p key={i} className="text-[11px] text-slate-600 leading-snug flex items-start gap-1.5">
                        <span className="mt-1.5 w-1 h-1 rounded-full bg-cyan-500 flex-shrink-0" />
                        <span>{line}</span>
                      </p>
                    ))}
                </div>
              </div>
            )}

            {decision.ai_escalate && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-amber-800">AI recommends escalation</p>
                  {decision.ai_escalate_reason && (
                    <p className="text-[11px] text-amber-700 leading-snug mt-0.5">{decision.ai_escalate_reason}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">Awaiting AI processing</p>
        )}
      </div>

      {/* Quota Adjustment */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">{finalized ? 'Allocated Value' : 'Quota Adjustment'}</p>
        <div>
          <label className="text-[11px] font-medium text-slate-600 mb-1 block">Allocated Volume</label>
          <input
            type="number"
            value={volume}
            onChange={(e) => onAdjustVolume?.(appeal.case_ref_id, Number(e.target.value))}
            max={resource.total_available_stock}
            min={0}
            readOnly={readOnly}
            disabled={readOnly}
            className="w-full h-9 px-3 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
          />
          <p className="text-[10px] text-slate-400 mt-1">Pool remaining: {resource.total_available_stock.toLocaleString()}</p>
        </div>
      </div>

      {finalized && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Reviewer Notes</p>
          {decision?.reviewer_notes ? (
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{decision.reviewer_notes}</p>
          ) : (
            <p className="text-xs text-slate-400 italic">No reviewer notes provided.</p>
          )}
        </div>
      )}

    </div>
  );
}
