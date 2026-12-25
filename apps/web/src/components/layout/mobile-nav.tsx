'use client';

import { LayoutDashboard, LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { logout } from '@/app/(auth)/actions';
import { Button, ButtonLink } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import type { AccountLabels, HeaderAccount } from './account';
import { HEADER_ACTIONS, isActive } from './nav-items';

/**
 * Hamburger menu under 1280px (FR-GLB-03, DESIGN.md §6: full-screen drawer).
 * Both header buttons stay at the top of the menu, because they do not fit
 * beside the logo on a 360px screen; signed-in users get only the buttons
 * that apply to them (headerActionsFor). A signed-in user sees their name with
 * My Dashboard and Logout at the end, in place of "Login" (FR-GLB-04).
 */
export function MobileNav({
  items,
  labels,
  actions = { hireTalent: true, joinTraining: true },
  account,
  accountLabels,
}: {
  items: { href: string; label: string }[];
  /** Which header buttons this user gets (headerActionsFor). */
  actions?: { hireTalent: boolean; joinTraining: boolean };
  labels: { open: string; close: string; title: string; hireTalent: string; joinTraining: string };
  account?: HeaderAccount | null;
  accountLabels: AccountLabels;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the menu when any link inside it is followed.
  const closeOnLink = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('a')) setOpen(false);
  };

  return (
    <div className="xl:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={labels.open}
        aria-expanded={open}
        className="inline-flex size-11 items-center justify-center rounded-md text-on-surface hover:bg-surface-alt focus-ring"
      >
        <Menu className="size-6" strokeWidth={1.75} aria-hidden />
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={labels.title}
        closeLabel={labels.close}
        variant="full"
      >
        <div className="flex flex-col gap-xl" onClick={closeOnLink}>
          {actions.hireTalent || actions.joinTraining ? (
            <div
              className={cn(
                'grid grid-cols-1 gap-sm',
                actions.hireTalent && actions.joinTraining && 'sm:grid-cols-2',
              )}
            >
              {actions.hireTalent ? (
                <ButtonLink href={HEADER_ACTIONS.hireTalent} variant="hire" fullWidth>
                  {labels.hireTalent}
                </ButtonLink>
              ) : null}
              {actions.joinTraining ? (
                <ButtonLink href={HEADER_ACTIONS.joinTraining} fullWidth>
                  {labels.joinTraining}
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
          <nav aria-label={labels.title}>
            <ul className="flex flex-col">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="border-b border-outline">
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex h-14 items-center text-h4 focus-ring',
                        active ? 'text-primary' : 'text-on-surface hover:text-primary',
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {account ? (
            <section aria-label={accountLabels.menu} className="flex flex-col gap-sm">
              <p className="truncate text-body-sm text-on-surface-variant">
                {accountLabels.signedInAs}{' '}
                <span className="font-semibold text-on-surface">{account.name}</span>
              </p>
              <div className="grid grid-cols-1 gap-sm sm:grid-cols-2">
                <ButtonLink href={account.dashboardHref} variant="secondary" fullWidth>
                  <LayoutDashboard className="size-5" strokeWidth={1.75} aria-hidden />
                  {accountLabels.dashboard}
                </ButtonLink>
                <form action={logout}>
                  <Button type="submit" variant="ghost" fullWidth>
                    <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
                    {accountLabels.logout}
                  </Button>
                </form>
              </div>
            </section>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
