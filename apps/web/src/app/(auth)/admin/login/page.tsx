import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AuthCardLayout } from '@/components/auth/auth-card-layout';
import { StaffLoginForm } from '@/components/auth/staff-login-form';
import { getSession, safeNext } from '@/lib/auth/session';
import { startStaffLogin, verifyStaffLogin } from '../../actions';
import { first, type SearchParams } from '../../search-params';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.staff');
  // Not linked from the site and not for search engines (screen map: A1).
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** A1 staff login with an emailed 6-digit code (FR-AUTH-09). */
export default async function StaffLoginPage({ searchParams }: Props) {
  const next = first((await searchParams).next);
  const user = await getSession();
  if (user) redirect(safeNext(next, user));
  return (
    <AuthCardLayout>
      <StaffLoginForm start={startStaffLogin} verify={verifyStaffLogin} next={next} />
    </AuthCardLayout>
  );
}
