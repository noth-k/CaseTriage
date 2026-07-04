'use client';

import Image from 'next/image';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useCallback } from 'react';
import { RoleSwitcher } from './RoleSwitcher';
import type { Role } from '@/lib/case-status';

export function TopNavigationBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  // Role switcher only belongs on the dashboard. Read role from the same
  // `?role=` query param the dashboard page resolves on the server, so the
  // header and the page stay in sync without prop drilling.
  const showSwitcher = pathname === '/';
  const roleParam = searchParams.get('role');
  const role: Role = roleParam === 'approver' ? 'approver' : 'reviewer';

  const handleRoleChange = useCallback(
    (next: Role) => {
      router.push(`/?role=${next}`);
      router.refresh();
    },
    [router]
  );

  return (
    <header className="bg-white border-b border-slate-200 h-22 flex items-center justify-between px-8 sticky top-0 z-30">
      <div className="flex items-center gap-4">
        <Image
          src="/logo.svg"
          alt="CaseTriage"
          width={0}
          height={0}
          sizes="100vw"
          priority
          style={{ width: 'auto', maxHeight: '52px', objectFit: 'contain' }}
        />
        <div className="w-px h-12 bg-slate-200" />
        <div>
          <span className="text-32xl font-bold text-slate-900 leading-tight">CaseTriage</span>
          <p className="text-xs text-slate-400 mt-0.5">AI-powered resource appeal adjudication</p>
        </div>
      </div>
      {showSwitcher && <RoleSwitcher value={role} onChange={handleRoleChange} />}
    </header>
  );
}
