'use client';

import { ChevronDown } from 'lucide-react';
import type { Role } from '@/lib/case-status';

export type { Role } from '@/lib/case-status';

interface RoleSwitcherProps {
  value: Role;
  onChange: (role: Role) => void;
}

const ROLE_LABELS: Record<Role, string> = {
  reviewer: 'Review Officer',
  approver: 'Approving Officer',
};

export function RoleSwitcher({ value, onChange }: RoleSwitcherProps) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Role)}
        className="appearance-none text-sm font-semibold bg-white border border-slate-300 rounded-lg pl-4 pr-9 py-2 text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-slate-400"
      >
        {Object.entries(ROLE_LABELS).map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
    </div>
  );
}
