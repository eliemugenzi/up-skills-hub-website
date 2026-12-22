import { Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DashboardPlaceholder } from '@/components/auth/dashboard-placeholder';
import { requireRole } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Dashboard');
  return { title: t('employerTitle'), robots: { index: false, follow: false } };
}

/** FR-AUTH-08: only the employer role reaches this page; the real dashboard replaces the placeholder. */
export default async function EmployerDashboardPage() {
  const [user, t] = await Promise.all([requireRole(Role.EMPLOYER), getTranslations('Dashboard')]);
  return <DashboardPlaceholder user={user} title={t('employerTitle')} />;
}
