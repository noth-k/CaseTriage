'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { Search, AlertTriangle, Sparkles, MoreVertical, CheckCircle, XCircle } from 'lucide-react';
import type { CaseView } from '@/lib/cases';
import type { Role } from '@/lib/case-status';

type TabKey = 'all' | 'pending' | 'escalated' | 'completed';

export type CaseLocalState = Record<string, { status?: string; label?: string }>;

interface QueuePanelProps {
  cases: CaseView[];
  onSelectCase: (caseRefId: string) => void;
  selectedCaseId: string | null;
  localStates: CaseLocalState;
  role: Role;
  onApprove: (caseRefId: string) => void;
  onReject: (caseRefId: string) => void;
  onEscalate: (caseRefId: string) => void;
}

const TABS: { key: TabKey; label: string; variant: string }[] = [
  { key: 'all', label: 'Active', variant: 'blue' },
  { key: 'pending', label: 'Pending', variant: 'amber' },
  { key: 'escalated', label: 'Escalated', variant: 'orange' },
  { key: 'completed', label: 'Completed', variant: 'green' },
];

function formatConfidence(raw: number): number {
  if (raw <= 1) return Math.round(raw * 100);
  return Math.round(raw);
}

function confidenceTone(pct: number): string {
  if (pct >= 80) return 'text-green-600';
  if (pct >= 50) return 'text-yellow-500';
  return 'text-red-600';
}

function isCaseFinalized(c: CaseView, ls?: { status?: string }): boolean {
  return ls?.status === 'APPROVED' || ls?.status === 'REJECTED' ||
    c.decision?.reviewer_decision === 'approve' || c.decision?.reviewer_decision === 'reject' ||
    c.appeal.status === 'approved' || c.appeal.status === 'rejected';
}


interface ActionMenuProps {
  caseRefId: string;
  disabled: boolean;
  role: Role;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onEscalate: (id: string) => void;
}

function ActionMenu({ caseRefId, disabled, role, onApprove, onReject, onEscalate }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (open && ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  if (disabled) return null;

  const allItems: { label: string; icon: React.ReactNode; onClick: () => void; hoverClass: string; reviewerOnly?: boolean }[] = [
    { label: 'Approve', icon: <CheckCircle className="w-3.5 h-3.5 text-green-600" />, onClick: () => onApprove(caseRefId), hoverClass: 'hover:bg-green-50' },
    { label: 'Reject', icon: <XCircle className="w-3.5 h-3.5 text-red-600" />, onClick: () => onReject(caseRefId), hoverClass: 'hover:bg-red-50' },
    { label: 'Escalate', icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />, onClick: () => onEscalate(caseRefId), hoverClass: 'hover:bg-amber-50', reviewerOnly: true },
  ];
  const items = allItems.filter((item) => !item.reviewerOnly || role !== 'approver');

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-7 h-7 rounded-md hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
        aria-label="Case actions"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-8 z-20 w-36 bg-white rounded-lg border border-slate-200 shadow-lg py-1">
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              onClick={() => { item.onClick(); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-xs text-slate-700 flex items-center gap-2 ${item.hoverClass}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function getOfficerBadge(c: CaseView, ls?: { status?: string }): { label: string; className: string } {
  if (ls?.status === 'APPROVED') return { label: 'Approved', className: 'bg-green-100 text-green-700' };
  if (ls?.status === 'REJECTED') return { label: 'Rejected', className: 'bg-red-100 text-red-700' };
  if (ls?.status === 'RETURNED') return { label: 'Returned', className: 'bg-cyan-100 text-cyan-700' };
  if (ls?.status === 'ESCALATED') return { label: 'Escalated', className: 'bg-amber-100 text-amber-700' };
  if (c.decision?.reviewer_decision === 'approve') return { label: 'Approved', className: 'bg-green-100 text-green-700' };
  if (c.decision?.reviewer_decision === 'reject') return { label: 'Rejected', className: 'bg-red-100 text-red-700' };
  if (c.appeal.status === 'escalated') return { label: 'Escalated', className: 'bg-amber-100 text-amber-700' };
  return { label: 'Awaiting', className: 'bg-slate-100 text-slate-500' };
}

export function QueuePanel({ cases, onSelectCase, selectedCaseId, localStates, role, onApprove, onReject, onEscalate }: QueuePanelProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const tabCounts = useMemo(() => ({
    all: cases.filter((c) => !isCaseFinalized(c, localStates[c.appeal.case_ref_id])).length,
    pending: cases.filter((c) => !isCaseFinalized(c, localStates[c.appeal.case_ref_id]) && c.appeal.status !== 'escalated' && !localStates[c.appeal.case_ref_id]?.status).length,
    escalated: cases.filter((c) => c.appeal.status === 'escalated' || localStates[c.appeal.case_ref_id]?.status === 'ESCALATED').length,
    completed: cases.filter((c) => isCaseFinalized(c, localStates[c.appeal.case_ref_id])).length,
  }), [cases, localStates]);

  const filteredCases = useMemo(() => {
    let filtered = cases;
    if (activeTab === 'pending') {
      filtered = filtered.filter((c) => !isCaseFinalized(c, localStates[c.appeal.case_ref_id]) && c.appeal.status !== 'escalated' && !localStates[c.appeal.case_ref_id]?.status);
    } else if (activeTab === 'escalated') {
      filtered = filtered.filter((c) => c.appeal.status === 'escalated' || localStates[c.appeal.case_ref_id]?.status === 'ESCALATED');
    } else if (activeTab === 'completed') {
      filtered = filtered.filter((c) => isCaseFinalized(c, localStates[c.appeal.case_ref_id]));
    } else {
      // 'all' shows active cases only — completed are visible only under the Completed tab
      filtered = filtered.filter((c) => !isCaseFinalized(c, localStates[c.appeal.case_ref_id]));
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter((c) => c.appeal.case_ref_id.toLowerCase().includes(q) || c.appeal.entity_name.toLowerCase().includes(q) || c.appeal.uen.toLowerCase().includes(q));
    }
    return filtered;
  }, [cases, activeTab, searchQuery, localStates]);

  return (
    <div className="w-full lg:w-[55%] min-w-0 flex flex-col">
      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg gap-0.5 overflow-x-auto max-w-full">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                activeTab === tab.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
              <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                tab.variant === 'blue' ? 'bg-blue-100 text-blue-700'
                  : tab.variant === 'amber' ? 'bg-amber-100 text-amber-700'
                  : tab.variant === 'red' ? 'bg-red-100 text-red-700'
                  : tab.variant === 'orange' ? 'bg-orange-100 text-orange-700'
                  : 'bg-green-100 text-green-700'
              }`}>{tabCounts[tab.key]}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search cases..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-56 h-9 pl-10 pr-3 border border-slate-300 rounded-lg text-sm bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Case List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm lg:flex-1 lg:overflow-y-auto">
        <div className="divide-y divide-slate-100">
          {filteredCases.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">No cases found</div>
          ) : (
            filteredCases.map((c) => {
              const isSelected = selectedCaseId === c.appeal.case_ref_id;
              const aiOutcome = c.decision?.ai_escalate
                ? 'ESCALATE'
                : c.decision?.ai_recommendation?.toLowerCase().includes('reject')
                  ? 'REJECT'
                  : c.decision
                    ? 'APPROVE'
                    : null;
              const confidence = c.decision ? formatConfidence(c.decision.ai_confidence) : null;
              const badge = getOfficerBadge(c, localStates[c.appeal.case_ref_id]);

              return (
                <div
                  key={c.appeal.case_ref_id}
                  onClick={() => onSelectCase(c.appeal.case_ref_id)}
                  className={`px-5 py-4 cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? 'bg-blue-50 border-l-4 border-l-blue-600'
                      : 'border-l-4 border-l-transparent hover:bg-slate-50'
                  } ${selectedCaseId && !isSelected ? 'opacity-60 hover:opacity-100' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{c.appeal.case_ref_id}</span>
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5 truncate">{c.appeal.entity_name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">UEN: {c.appeal.uen} · {c.appeal.ssic_description}</p>

                      {/* AI insight — grouped: header + recommendation + confidence + summary */}
                      <div className="mt-2 pl-2.5 pr-2 py-1.5 border-l-2 border-cyan-400 bg-cyan-50/40 rounded-r-md">
                        {c.decision ? (
                          <>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-700 uppercase tracking-wider">
                                <Sparkles className="w-2.5 h-2.5" />
                                AI Pre-Assessment
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className={`inline-flex items-center px-1.5 py-0 rounded text-[10px] font-bold ${
                                aiOutcome === 'REJECT'
                                  ? 'bg-red-100 text-red-700'
                                  : aiOutcome === 'ESCALATE'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-green-100 text-green-700'
                              }`}>{aiOutcome}</span>
                              <span className={`text-[10px] font-semibold ${confidenceTone(confidence ?? 0)}`}>{confidence}%</span>
                              <span className="text-[10px] text-slate-400">confidence</span>
                            </div>
                            {c.decision.ai_summary && (
                              <p className="text-xs text-slate-600 leading-snug mt-1 whitespace-pre-line">
                                {c.decision.ai_summary}
                              </p>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 italic">
                            <Sparkles className="w-3 h-3" />
                            Awaiting AI assessment
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
                      {/* Officer status */}
                      <span
                        title="Officer status"
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>

                      {/* Action menu */}
                      <ActionMenu
                        caseRefId={c.appeal.case_ref_id}
                        disabled={isCaseFinalized(c, localStates[c.appeal.case_ref_id]) || (role === 'reviewer' && (c.appeal.status === 'escalated' || localStates[c.appeal.case_ref_id]?.status === 'ESCALATED'))}
                        role={role}
                        onApprove={onApprove}
                        onReject={onReject}
                        onEscalate={onEscalate}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
