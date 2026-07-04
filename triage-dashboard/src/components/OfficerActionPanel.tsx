'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Minus, AlertCircle } from 'lucide-react';
import { formatSGTime } from '@/lib/utils';

interface OfficerActionPanelProps {
  caseRefId: string;
  officerName: string;
  timestamp: string;
  requestedQty: number;
  aiProposedQty: number;
  totalAvailableStock: number;
  reservedStock: number;
  draftReply: string;
}

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'submitting'; action: 'approve' | 'reject' | 'escalate' }
  | { kind: 'error'; message: string };

export function OfficerActionPanel({
  caseRefId,
  officerName,
  timestamp,
  requestedQty,
  aiProposedQty,
  totalAvailableStock,
  reservedStock,
  draftReply,
}: OfficerActionPanelProps) {
  const router = useRouter();
  const [approvedQty, setApprovedQty] = useState(aiProposedQty);
  const [notes, setNotes] = useState('');
  const [submit, setSubmit] = useState<SubmitState>({ kind: 'idle' });

  // Cap: an officer can approve at most all non-approved stock. Reserved stock
  // is held by other in-flight cases; over-approval eats into it and triggers
  // a re-analysis of those cases (see /api/decisions).
  const maxApproveAmount = totalAvailableStock + reservedStock;
  const overCap = approvedQty > maxApproveAmount;
  const busy = submit.kind === 'submitting';

  async function postDecision(action: 'approve' | 'reject' | 'escalate') {
    setSubmit({ kind: 'submitting', action });
    try {
      const res = await fetch('/api/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          case_ref_id: caseRefId,
          action,
          reason: notes,
          ...(action === 'approve' ? { final_amount: approvedQty } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSubmit({ kind: 'error', message: body.error ?? `Request failed (${res.status})` });
        return;
      }
      setSubmit({ kind: 'idle' });
      router.refresh();
    } catch (err) {
      setSubmit({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-5 space-y-5">
      <div>
        <h3 className="text-base font-semibold text-[--text-primary]">Officer Decision</h3>
        <p className="text-xs text-[--text-secondary] mt-1">
          {officerName} · {formatSGTime(timestamp)}
        </p>
      </div>

      <div>
        <label className="text-xs text-[--text-secondary] block mb-2">Approved Quantity</label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setApprovedQty(Math.max(0, approvedQty - 1))}
            disabled={busy}
            className="w-10 h-16 border border-[--border-color] rounded-lg flex items-center justify-center hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <Minus className="w-4 h-4 text-[--text-secondary]" />
          </button>
          <div
            className={`flex-1 h-16 border rounded-lg flex items-center justify-center ${
              overCap ? 'border-[--danger-red] bg-[--danger-red-light]' : 'border-[--border-color]'
            }`}
          >
            <span className="text-xl font-bold text-[--text-primary]">{approvedQty}</span>
          </div>
          <button
            onClick={() => setApprovedQty(approvedQty + 1)}
            disabled={busy}
            className="w-10 h-16 border border-[--border-color] rounded-lg flex items-center justify-center hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4 text-[--text-secondary]" />
          </button>
        </div>
        <p className="text-xs text-[--text-secondary] mt-2">
          Requested: {requestedQty} boxes. AI Proposed: {aiProposedQty} boxes. Max approvable:{' '}
          {maxApproveAmount} boxes (available {totalAvailableStock} + reserved {reservedStock}).
        </p>
        {overCap && (
          <div className="mt-2 flex items-start gap-2 text-xs text-[--danger-red]">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Approval exceeds available stock. The maximum you can approve is {maxApproveAmount} boxes.
            </span>
          </div>
        )}
        {approvedQty > aiProposedQty && !overCap && (
          <div className="mt-2 flex items-start gap-2 text-xs text-[--warning-amber]">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Approving above AI-proposed {aiProposedQty} will return other active cases to AI re-analysis.
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <button
          onClick={() => postDecision('approve')}
          disabled={busy || overCap}
          className="w-full h-11 bg-[--success-green] text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submit.kind === 'submitting' && submit.action === 'approve' ? 'Approving…' : 'Approve'}
        </button>
        <button
          onClick={() => postDecision('reject')}
          disabled={busy}
          className="w-full h-11 bg-[--danger-red] text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {submit.kind === 'submitting' && submit.action === 'reject' ? 'Rejecting…' : 'Reject'}
        </button>
        <button
          onClick={() => postDecision('escalate')}
          disabled={busy}
          className="w-full h-11 bg-[--warning-amber-light] border border-[--warning-amber] text-[--warning-amber] text-sm font-semibold rounded-lg hover:bg-[--warning-amber]/10 transition-colors disabled:opacity-50"
        >
          {submit.kind === 'submitting' && submit.action === 'escalate' ? 'Escalating…' : 'Escalate to Agency'}
        </button>
        {submit.kind === 'error' && (
          <div className="flex items-start gap-2 text-xs text-[--danger-red] mt-1">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{submit.message}</span>
          </div>
        )}
      </div>

      <div>
        <label className="text-xs text-[--text-secondary] block mb-2">Decision Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add rationale or notes for audit trail…"
          className="w-full h-24 border border-[--border-color] rounded-lg px-3 py-2 text-sm text-[--text-primary] placeholder:text-[--text-disabled] resize-none focus:outline-none focus:ring-2 focus:ring-[--primary-blue]"
        />
        <p className="text-xs text-[--text-disabled] mt-1">
          This note will be attached to the case record and included in the reply to the company.
        </p>
      </div>

      <div>
        <label className="text-xs text-[--text-secondary] block mb-2">Draft Reply to Company</label>
        <div className="relative bg-[--background-color] rounded-lg p-3 h-32 overflow-y-auto">
          <p className="text-sm text-[--text-secondary] leading-relaxed">{draftReply}</p>
        </div>
        <button className="text-xs text-[--primary-blue] hover:underline mt-2">
          Edit Reply
        </button>
      </div>

      <button className="w-full h-12 bg-[--primary-blue] text-white text-sm font-semibold rounded-lg hover:bg-[--primary-blue-dark] transition-colors">
        Confirm and Send Reply
      </button>
    </div>
  );
}
