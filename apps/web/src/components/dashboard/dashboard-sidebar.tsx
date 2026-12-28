'use client';

import { LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMessagesLive } from '@/components/messages/messages-live';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { Avatar } from '@/components/ui/avatar';
import { Dialog } from '@/components/ui/dialog';
import { logout } from '@/app/(auth)/actions';
import { cn } from '@/lib/cn';
import { activeNavItem, DASHBOARD_NAV, type DashboardNavKind } from './dashboard-nav';

export type DashboardCounts = {
  newRegistrations?: number;
  pendingEmployers?: number;
  newContactMessages?: number;
  newServiceRequests?: number;
  pendingTasks?: number;
  openDisputes?: number;
  newApplicants?: number;
  unreadMessages?: number;
  certificateRequests?: number;
  reviewQueue?: number;
};
export type DashboardPerson = { name: string; detail: string };

/**
 * DESIGN.md §5 dashboards: the 248px sidebar on desktop (from 1024px) and,
 * on smaller screens, a 64px top bar with a menu button that opens the same
 * links full screen. Links without a page yet are shown greyed with "Soon",
 * as in the designs, and are not focusable.
 */
export function DashboardSidebar({
  kind,
  person,
  counts = {},
}: {
  kind: DashboardNavKind;
  person: DashboardPerson;
  counts?: DashboardCounts;
}) {
  const t = useTranslations('DashboardShell');
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const title = t(`items.${activeNavItem(kind, pathname)?.key ?? 'overview'}`);

  const brand = (
    <span className="flex items-center gap-sm">
      <Logo className="[&_img]:size-10 [&>span]:text-label" />
      {kind === 'ADMIN' || kind === 'TRAINER' ? (
        <span className="rounded-full bg-accent-container px-sm text-caption text-on-accent-container">
          {t('staff')}
        </span>
      ) : null}
    </span>
  );

  return (
    <>
      {/* Mobile and tablet: top bar with the menu button. */}
      <div className="sticky top-0 z-20 flex h-16 items-center justify-between gap-md border-b border-outline bg-surface px-lg lg:hidden">
        <span className="truncate text-h4 text-on-surface">{title}</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('openMenu')}
          aria-expanded={open}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface hover:bg-surface-alt focus-ring"
        >
          <Menu className="size-6" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={brand}
        closeLabel={t('closeMenu')}
        variant="full"
      >
        <div
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('a')) setOpen(false);
          }}
          className="flex min-h-full flex-col"
        >
          <NavLinks kind={kind} counts={counts} pathname={pathname} />
          <PersonFooter person={person} />
        </div>
      </Dialog>

      {/* Desktop: fixed sidebar. */}
      <aside className="sticky top-0 hidden h-dvh w-sidebar shrink-0 flex-col border-r border-outline bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-outline px-lg">
          <Link href="/" className="rounded-full focus-ring">
            {brand}
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-md py-lg">
          <NavLinks kind={kind} counts={counts} pathname={pathname} />
        </div>
        <PersonFooter person={person} />
      </aside>
    </>
  );
}

function NavLinks({
  kind,
  counts,
  pathname,
}: {
  kind: DashboardNavKind;
  counts: DashboardCounts;
  pathname: string;
}) {
  const t = useTranslations('DashboardShell');
  const active = activeNavItem(kind, pathname);
  // Employers and trainees get the unread-message badge live over the socket.
  const live = useMessagesLive();
  return (
    <nav aria-label={t('navLabel')}>
      <ul className="flex flex-col gap-lg">
        {DASHBOARD_NAV[kind].map((group, index) => (
          <li
            key={group.key ?? index}
            className={cn(index > 0 && !group.key && 'border-t border-outline pt-lg')}
          >
            {group.key ? (
              <p className="px-md pb-xs text-overline text-on-surface-variant uppercase">
                {t(`groups.${group.key}`)}
              </p>
            ) : null}
            <ul className="flex flex-col gap-xs">
              {group.items.map((item) => {
                const Icon = item.icon;
                const label = t(`items.${item.key}`);
                const count =
                  item.count === 'unreadMessages' && live
                    ? live.unread
                    : item.count
                      ? (counts[item.count] ?? 0)
                      : 0;
                if (!item.href) {
                  return (
                    <li key={item.key}>
                      <span
                        aria-disabled
                        className="flex min-h-11 items-center gap-md rounded-md px-md text-body-sm text-on-surface-variant/70"
                      >
                        <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                        <span className="flex-1">{label}</span>
                        <span className="rounded-full bg-surface-alt px-sm text-caption text-on-surface-variant">
                          {t('soon')}
                        </span>
                      </span>
                    </li>
                  );
                }
                const current = active === item;
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'flex min-h-11 items-center gap-md rounded-md px-md text-body-sm transition-colors duration-120 ease-out focus-ring',
                        current
                          ? 'bg-primary-container font-semibold text-on-primary-container'
                          : 'text-on-surface hover:bg-surface-alt',
                      )}
                    >
                      <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                      <span className="flex-1">{label}</span>
                      {count > 0 ? (
                        <span className="rounded-full bg-primary-container px-sm text-caption text-on-primary-container">
                          {count}
                          <span className="sr-only"> {t('countLabel', { count })}</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PersonFooter({ person }: { person: DashboardPerson }) {
  const t = useTranslations('DashboardShell');
  return (
    <div className="mt-auto flex items-center gap-md border-t border-outline px-lg py-md">
      <Avatar name={person.name} src={null} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-label text-on-surface">{person.name}</p>
        <p className="truncate text-caption text-on-surface-variant">{person.detail}</p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          aria-label={t('logout')}
          title={t('logout')}
          className="inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt hover:text-on-surface focus-ring"
        >
          <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </form>
    </div>
  );
}
