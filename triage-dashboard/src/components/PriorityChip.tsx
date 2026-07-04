import { PRIORITY_TONE_CLASSES, type PriorityGroup } from '@/lib/case-status';

interface PriorityChipProps {
  group: PriorityGroup;
  reference?: string;
}

export function PriorityChip({ group, reference }: PriorityChipProps) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-xs font-semibold ${PRIORITY_TONE_CLASSES[group]}`}>
      Group {group}{reference && ` (${reference})`}
    </span>
  );
}
