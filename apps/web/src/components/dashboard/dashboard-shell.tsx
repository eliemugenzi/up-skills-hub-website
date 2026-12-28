import { MemberKind, Role, type SessionUser } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { type DashboardNavKind } from './dashboard-nav';
import { type DashboardCounts, DashboardSidebar } from './dashboard-sidebar';

/** Which sidebar a signed-in user gets. */
export function navKindFor(user: SessionUser): DashboardNavKind {
  if (user.role === Role.ADMIN) return 'ADMIN';
  if (user.role === Role.TRAINER) return 'TRAINER';
  if (user.role === Role.EMPLOYER) return 'EMPLOYER';
  return user.memberKind === MemberKind.INTERN ? 'INTERN' : 'TRAINEE';
}

/**
 * The frame of every dashboard page (DESIGN.md §5): sidebar, then the page
 * on the cream surface. Pages render their own <h1> inside.
 */
export async function DashboardShell({
  user,
  counts,
  children,
}: {
  user: SessionUser;
  counts?: DashboardCounts;
  children: ReactNode;
}) {
  const t = await getTranslations('DashboardShell');
  const kind = navKindFor(user);
  // Trainees and interns are known by their ID; others by their role.
  const detail = user.memberId ?? t(`roles.${kind}`);
  return (
    <div className="min-h-screen bg-surface-alt lg:flex">
      <DashboardSidebar kind={kind} person={{ name: user.displayName, detail }} counts={counts} />
      <main id="main" className="min-w-0 flex-1">
        {children}
      </main>
    </div>
  );
}
