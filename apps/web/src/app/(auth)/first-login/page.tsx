import { DASHBOARD_PATHS, MemberKind, Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AuthCardLayout } from '@/components/auth/auth-card-layout';
import { FirstLoginForm } from '@/components/auth/first-login-form';
import { OnboardingSteps } from '@/components/auth/onboarding-steps';
import { Badge } from '@/components/ui/badge';
import { getSession } from '@/lib/auth/session';
import { setFirstPassword } from '../actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.firstLogin');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** A4 first login: a new password before anything else (FR-AUTH-03). */
export default async function FirstLoginPage() {
  const user = await getSession();
  if (!user) redirect('/login');
  if (!user.mustChangePassword) redirect(DASHBOARD_PATHS[user.role]);

  const t = await getTranslations('Auth.firstLogin');
  const firstName = user.displayName.split(' ')[0] ?? user.displayName;
  const isMember = user.role === Role.TRAINEE && user.memberId;

  return (
    <AuthCardLayout wide below={isMember ? <OnboardingSteps kind={user.memberKind} /> : null}>
      <div className="flex flex-col gap-xl">
        <div className="flex flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h2">
            {t('title', { name: firstName })}
          </h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        {isMember ? (
          <div className="flex flex-wrap gap-sm">
            <Badge className="border border-outline">
              {user.memberKind === MemberKind.INTERN
                ? t('internId', { id: user.memberId! })
                : t('traineeId', { id: user.memberId! })}
            </Badge>
            {user.program ? <Badge tone="skill">{user.program}</Badge> : null}
          </div>
        ) : user.email ? (
          <Badge className="self-start border border-outline">{user.email}</Badge>
        ) : null}
        <FirstLoginForm action={setFirstPassword} />
      </div>
    </AuthCardLayout>
  );
}
