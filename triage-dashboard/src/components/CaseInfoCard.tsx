import { StatusBadge } from './StatusBadge';
import { FileText, Download } from 'lucide-react';
import { priorityToGroup } from '@/lib/case-status';
import type { Appeal } from '@/lib/cases';
import { formatSGTime } from '@/lib/utils';

type CaseInfoCardProps = Pick<
  Appeal,
  | 'case_ref_id'
  | 'status'
  | 'entity_name'
  | 'uen'
  | 'ssic'
  | 'ssic_description'
  | 'priority_tier'
  | 'num_employees'
  | 'contracted_agency'
  | 'submitted_at'
  | 'reason_for_appeal'
> & {
  documents?: { name: string; url: string }[];
};

export function CaseInfoCard({
  case_ref_id,
  status,
  entity_name,
  uen,
  ssic,
  ssic_description,
  priority_tier,
  num_employees,
  contracted_agency,
  submitted_at,
  reason_for_appeal,
  documents = [],
}: CaseInfoCardProps) {
  const priorityGroup = priorityToGroup(priority_tier);

  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <div className="flex justify-between items-start mb-4">
        <span className="text-xs text-[--text-secondary] font-mono">{case_ref_id}</span>
        <StatusBadge status={status} />
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-4 mb-6">
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Entity Name</label>
          <p className="text-sm text-[--text-primary]">{entity_name}</p>
        </div>
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">UEN</label>
          <p className="text-sm text-[--text-primary]">{uen}</p>
        </div>
        {ssic && (
          <div>
            <label className="text-xs text-[--text-secondary] block mb-1">SSIC Code</label>
            <p className="text-sm text-[--text-primary]">
              {ssic} {ssic_description && `(${ssic_description})`}
            </p>
          </div>
        )}
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Priority Group</label>
          <p className="text-sm text-[--text-primary]">Group {priorityGroup}</p>
        </div>
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">No. of Outdoor Workers</label>
          <p className="text-sm text-[--text-primary]">{num_employees}</p>
        </div>
        {contracted_agency && (
          <div>
            <label className="text-xs text-[--text-secondary] block mb-1">WOG Agency Indicated</label>
            <p className="text-sm text-[--text-primary]">{contracted_agency}</p>
          </div>
        )}
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Submitted On</label>
          <p className="text-sm text-[--text-primary]">{formatSGTime(submitted_at)}</p>
        </div>
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Submission Channel</label>
          <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[--primary-blue-light] text-[--primary-blue] text-xs font-semibold">
            ApplySG
          </span>
        </div>
      </div>

      <div className="h-px bg-[--border-color] my-5" />

      <div className="mb-5">
        <h4 className="text-sm font-semibold text-[--text-primary] mb-2">Company&apos;s Message</h4>
        <p className="text-sm text-[--text-primary] leading-relaxed">{reason_for_appeal}</p>
      </div>

      {documents.length > 0 && (
        <div>
          <label className="text-xs text-[--text-secondary] block mb-2">Supporting Documents</label>
          <div className="flex flex-col gap-2">
            {documents.map((doc, index) => (
              <div key={index} className="flex items-center justify-between border border-[--border-color] rounded-[6px] px-3 py-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[--text-secondary]" />
                  <span className="text-xs text-[--text-primary]">{doc.name}</span>
                </div>
                <button className="flex items-center gap-1 text-xs text-[--primary-blue] hover:underline">
                  <Download className="w-3 h-3" />
                  Download
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
