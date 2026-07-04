'use client';

import { hoursRemaining, slaUrgency } from '@/lib/sla';

interface SLACountdownProps {
  submittedAt: string;
}

const URGENCY_CLASSES = {
  critical: 'text-[--danger-red] font-bold',
  high: 'text-[--danger-red]',
  medium: 'text-[--warning-amber]',
  low: 'text-[--text-secondary]',
};

export function SLACountdown({ submittedAt }: SLACountdownProps) {
  const hrs = hoursRemaining(submittedAt);
  const urgency = slaUrgency(submittedAt);

  const display = hrs < 1
    ? `<1h remaining`
    : hrs < 24
      ? `${Math.round(hrs)}h remaining`
      : `${Math.round(hrs / 24)}d ${Math.round(hrs % 24)}h remaining`;

  return (
    <span className={`text-sm ${URGENCY_CLASSES[urgency]}`}>
      {display}
    </span>
  );
}
