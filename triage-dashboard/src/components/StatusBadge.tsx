import { Sparkles } from 'lucide-react';
import { STATUS_META, STATUS_TONE_CLASSES, type AppealStatus } from '@/lib/case-status';

interface StatusBadgeProps {
  status: AppealStatus;
}

const FALLBACK_META = { label: '', tone: 'neutral' as const, showSparkle: false };

export function StatusBadge({ status }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  if (!meta && typeof window !== 'undefined') {
    console.warn(`StatusBadge: unknown status "${status}" — rendering neutral.`);
  }
  const { label, tone, showSparkle } = meta ?? { ...FALLBACK_META, label: status };

  return (
    <div className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-[6px] text-xs font-semibold ${STATUS_TONE_CLASSES[tone]}`}>
      {showSparkle && <Sparkles className="w-3 h-3" />}
      <span>{label}</span>
    </div>
  );
}
