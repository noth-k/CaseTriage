import { AlertTriangle, Zap, Clock } from 'lucide-react';
import type { DashboardMetrics } from '@/lib/cases';

interface SLAAlertTickerProps {
  metrics: DashboardMetrics;
}

export function SLAAlertTicker({ metrics }: SLAAlertTickerProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center gap-x-4 md:gap-x-8 gap-y-1.5 text-sm" style={{ backgroundColor: '#1E3A8A' }}>
      <div className="flex items-center gap-2 text-white">
        <Zap className="w-4 h-4 text-yellow-300" />
        <span className="font-medium">System Inflow:</span>
        <span className="text-blue-100">{metrics.inflowToday} cases today</span>
      </div>
      <div className="hidden md:block w-px h-4 bg-blue-400/30" />
      <div className="flex items-center gap-2 text-white">
        <AlertTriangle className="w-4 h-4 text-amber-300" />
        <span className="font-medium">Urgent Escalations:</span>
        <span className="text-blue-100">{metrics.escalated} Active</span>
      </div>
      <div className="hidden md:block w-px h-4 bg-blue-400/30" />
      <div className="flex items-center gap-2 text-white">
        <Clock className="w-4 h-4 text-red-300" />
        <span className="font-medium">Critical Deadlines:</span>
        <span className="text-blue-100">&lt; 3 Hours: {metrics.criticalDeadlines} cases</span>
      </div>
    </div>
  );
}
