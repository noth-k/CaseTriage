'use client';

import { Briefcase, Package } from 'lucide-react';
import type { DashboardMetrics } from '@/lib/cases';
interface HeroMetricsProps {
  metrics: DashboardMetrics;
}

interface CardProps {
  label: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  variant: 'default' | 'warning' | 'error' | 'info';
  children?: React.ReactNode;
}

function Card({ label, value, subtitle, icon, variant, children }: CardProps) {
  const styles = {
    default: 'border-slate-200 hover:border-blue-300',
    warning: 'border-amber-200 bg-amber-50/30 hover:border-amber-300',
    error: 'border-red-200 bg-red-50/30 hover:border-red-300',
    info: 'border-cyan-200 bg-cyan-50/30 hover:border-cyan-300',
  }[variant];

  const iconStyles = {
    default: 'bg-blue-100 text-blue-600',
    warning: 'bg-amber-100 text-amber-600',
    error: 'bg-red-100 text-red-600',
    info: 'bg-cyan-100 text-cyan-600',
  }[variant];

  return (
    <div className={`bg-white border rounded-xl p-3 sm:p-3.5 h-full flex flex-col transition-all duration-200 hover:shadow-md cursor-default ${styles}`}>
      <div className="flex items-start justify-between mb-1.5">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={`w-6 h-6 rounded-md flex items-center justify-center ${iconStyles}`}>
          {icon}
        </div>
      </div>
      <p className="text-xl font-bold text-slate-900 leading-tight">{value}</p>
      <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      {children && <div className="mt-auto pt-2">{children}</div>}
    </div>
  );
}

export function HeroMetrics({ metrics }: HeroMetricsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 px-4 sm:px-6 lg:px-8 py-3">
      {/* Workload */}
      <div className="lg:col-span-6">
        <Card label="My Active Workload" value={metrics.totalActive} subtitle={`Total: ${metrics.totalCases} · Handled: ${metrics.totalHandled}`} icon={<Briefcase className="w-3.5 h-3.5" />} variant="default">
          <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-blue-600" style={{ width: `${metrics.totalCases > 0 ? Math.round((metrics.totalHandled / metrics.totalCases) * 100) : 0}%` }} />
          </div>
        </Card>
      </div>

      {/* Quota Pool */}
      <div className="lg:col-span-6">
        <Card label="Quota Pool Status" value={`${metrics.quotaAllocatedPercent}% Used`} subtitle={`Remaining: ${metrics.quotaRemainingUnits.toLocaleString()} units`} icon={<Package className="w-3.5 h-3.5" />} variant="default">
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
            <div className="h-full bg-green-500" style={{ width: `${metrics.quotaTotalStock > 0 ? Math.round((metrics.quotaApprovedUnits / metrics.quotaTotalStock) * 100) : 0}%` }} />
            <div className="h-full bg-amber-400" style={{ width: `${metrics.quotaTotalStock > 0 ? Math.round((metrics.quotaReservedUnits / metrics.quotaTotalStock) * 100) : 0}%` }} />
          </div>
          <div className="flex gap-2.5 mt-1.5 text-[10px] text-slate-500">
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm bg-green-500" />Approved: {metrics.quotaApprovedUnits.toLocaleString()}</span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm bg-amber-400" />Reserved: {metrics.quotaReservedUnits.toLocaleString()}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
