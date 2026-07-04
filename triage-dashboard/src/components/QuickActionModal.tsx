'use client';

import { useState, useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';

export type QuickActionType = 'approve' | 'reject';

interface QuickActionModalProps {
  visible: boolean;
  actionType: QuickActionType;
  caseRefId: string;
  aiSuggestedRationale: string;
  proposedAmount?: number;
  approveCap?: number;
  availableStock?: number;
  reservedStock?: number;
  submitting?: boolean;
  errorMessage?: string | null;
  onConfirm: (reason: string, useAiRationale: boolean) => void;
  onCancel: () => void;
}

export function QuickActionModal({
  visible,
  actionType,
  caseRefId,
  aiSuggestedRationale,
  proposedAmount,
  approveCap,
  availableStock,
  reservedStock,
  submitting,
  errorMessage,
  onConfirm,
  onCancel,
}: QuickActionModalProps) {
  const [reason, setReason] = useState('');
  const [useAiRationale, setUseAiRationale] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (visible) {
      setReason('');
      setUseAiRationale(true);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [visible]);

  if (!visible) return null;

  const isReject = actionType === 'reject';
  const title = isReject ? 'Confirm Rejection' : 'Confirm Approval';
  const overCap =
    actionType === 'approve' &&
    proposedAmount != null &&
    approveCap != null &&
    proposedAmount > approveCap;
  const confirmDisabled = Boolean(submitting) || overCap;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-lg w-full max-w-lg mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            {title} for <span className="font-mono text-sm">{caseRefId}</span>
          </h2>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-slate-600">
            Please provide the operational justification below for the audit log:
          </p>

          <textarea
            ref={textareaRef}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={isReject
              ? 'Input specific reasons for rejection (e.g., Ineligible SSIC, Vague justification)...'
              : 'Input justification for approval (e.g., Meets all criteria, Valid documentation)...'
            }
            className="w-full h-28 px-4 py-3 border border-slate-300 rounded-lg text-sm resize-none bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          />

          {aiSuggestedRationale && (
            <label className="flex items-start gap-3 text-sm cursor-pointer p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={useAiRationale}
                onChange={(e) => setUseAiRationale(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-slate-600">
                <span className="font-medium text-slate-900">AI Suggested: </span>
                {aiSuggestedRationale}
              </span>
            </label>
          )}

          {actionType === 'approve' && proposedAmount != null && approveCap != null && (
            <div
              className={`rounded-lg border px-3 py-2 text-sm ${
                overCap
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className={`w-4 h-4 mt-0.5 shrink-0 ${overCap ? 'text-red-600' : 'text-slate-400'}`}
                />
                <div>
                  <div>
                    Approving <span className="font-semibold">{proposedAmount}</span> of{' '}
                    <span className="font-semibold">{approveCap}</span> max approvable
                    {availableStock != null && reservedStock != null && (
                      <span className="text-xs opacity-80">
                        {' '}
                        ({availableStock} available + {reservedStock} reserved)
                      </span>
                    )}
                    .
                  </div>
                  {overCap && (
                    <div className="mt-1 font-medium">
                      This approval exceeds the available stock and cannot be submitted.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
          <button
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2.5 text-sm font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason, useAiRationale)}
            disabled={confirmDisabled}
            className="px-4 py-2.5 text-sm font-semibold text-white rounded-lg transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none disabled:active:scale-100"
            style={{ backgroundColor: isReject ? '#DC2626' : '#16A34A' }}
          >
            {submitting ? 'Submitting…' : 'Confirm & Proceed'}
          </button>
        </div>
      </div>
    </div>
  );
}
