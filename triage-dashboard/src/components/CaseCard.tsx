import Link from 'next/link';
import { PriorityChip } from './PriorityChip';
import { priorityToGroup, statusLabel } from '@/lib/case-status';
import { toPercent } from '@/lib/utils';
import type { Appeal } from '@/lib/cases';

type CaseCardProps = Pick<
  Appeal,
  'case_ref_id' | 'entity_name' | 'ssic' | 'status' | 'priority_tier' | 'submitted_at'
> & {
  href: string;
  aiConfidence?: number;
};

export function CaseCard({
  href,
  case_ref_id,
  entity_name,
  ssic,
  status,
  priority_tier,
  submitted_at,
  aiConfidence,
}: CaseCardProps) {
  return (
    <Link
      href={href}
      className="block w-full p-5 rounded-xl bg-white transition-all cursor-pointer shadow-sm hover:shadow-md hover:border hover:border-[--border-color]"
    >
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs text-[--text-secondary] font-mono">{case_ref_id}</span>
        <span className="text-xs text-[--text-secondary]">{statusLabel(status)}</span>
      </div>

      <div className="text-sm font-semibold text-[--text-primary] mb-2">
        {entity_name}
      </div>

      <div className="flex items-center gap-2 mb-3">
        {ssic && <span className="text-xs text-[--text-secondary]">SSIC {ssic}</span>}
        <PriorityChip group={priorityToGroup(priority_tier)} />
      </div>

      <div className="flex justify-between items-center">
        <span className="text-xs text-[--text-disabled]">{submitted_at}</span>
        {aiConfidence !== undefined && (
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[--ai-purple-light] text-[--ai-purple] text-xs font-semibold">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L9.19 8.63L2 9.24L7.46 13.97L5.82 21L12 17.27L18.18 21L16.54 13.97L22 9.24L14.81 8.63L12 2Z" />
            </svg>
            AI {toPercent(aiConfidence)}%
          </div>
        )}
      </div>
    </Link>
  );
}
