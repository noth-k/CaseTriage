import { FileText, Sparkles, UserCheck, Building2, ScrollText, type LucideIcon } from 'lucide-react';
import { formatSGTime } from '@/lib/utils';
import type { TimelineEvent, TimelineEventType } from '@/lib/cases';

interface CaseTimelineProps {
  events: TimelineEvent[];
}

const ICON_BY_TYPE: Record<TimelineEventType, LucideIcon> = {
  submission: FileText,
  ai: Sparkles,
  officer: UserCheck,
  agency: Building2,
  decision: ScrollText,
};

export function CaseTimeline({ events }: CaseTimelineProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <h3 className="text-base font-semibold text-(--text-primary) mb-5">Case Timeline</h3>

      <ol className="relative">
        {events.map((event, index) => {
          const Icon = ICON_BY_TYPE[event.type];
          const isLast = index === events.length - 1;
          const isCompleted = event.status === 'completed';
          const isActive = event.status === 'active';

          const nodeClasses = isCompleted
            ? 'bg-(--success-green) text-white'
            : isActive
            ? 'bg-(--primary-blue) text-white ring-4 ring-(--primary-blue)/15'
            : 'bg-white border-2 border-(--border-strong) text-(--text-disabled)';

          const connectorClasses = isCompleted
            ? 'bg-(--success-green)'
            : 'bg-(--border-color)';

          return (
            <li key={index} className="relative flex gap-4 pb-6 last:pb-0">
              {!isLast && (
                <span
                  aria-hidden
                  className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${connectorClasses}`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${nodeClasses}`}
              >
                <Icon className="h-4 w-4" />
              </div>

              <div className="flex-1 pt-0.5">
                <p
                  className={`text-sm leading-snug ${
                    isActive
                      ? 'font-semibold text-(--primary-blue)'
                      : 'font-medium text-(--text-primary)'
                  }`}
                >
                  {event.description}
                </p>
                {event.detail && (
                  <p className="mt-0.5 text-xs text-(--text-secondary)">{event.detail}</p>
                )}
                {event.timestamp && (
                  <p className="mt-1 text-xs text-(--text-disabled)">
                    {formatSGTime(event.timestamp)}
                  </p>
                )}
                {isActive && !event.timestamp && (
                  <p className="mt-1 text-xs italic text-(--text-disabled)">In progress…</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
