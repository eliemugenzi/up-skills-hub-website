'use client';

import { LayoutDashboard, LogOut } from 'lucide-react';
import { useTransition } from 'react';
import { logout } from '@/app/(auth)/actions';
import { Menu } from '@/components/ui/menu';
import type { AccountLabels, HeaderAccount } from './account';

const icon = 'size-4 shrink-0';

/** Desktop header: the user's name in place of "Login", opening My Dashboard and Logout (FR-GLB-04). */
export function AccountMenu({
  account,
  labels,
}: {
  account: HeaderAccount;
  labels: AccountLabels;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Menu
      label={labels.menu}
      trigger={account.name}
      disabled={pending}
      items={[
        {
          label: labels.dashboard,
          href: account.dashboardHref,
          icon: <LayoutDashboard className={icon} strokeWidth={1.75} aria-hidden />,
        },
        {
          label: labels.logout,
          icon: <LogOut className={icon} strokeWidth={1.75} aria-hidden />,
          onSelect: () => startTransition(() => logout()),
        },
      ]}
    />
  );
}
