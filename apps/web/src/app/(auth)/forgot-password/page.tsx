import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AuthCardLayout } from '@/components/auth/auth-card-layout';
import { BackToLogin } from '@/components/auth/back-to-login';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { LinkTabs } from '@/components/ui/link-tabs';
import { requestPasswordReset } from '../actions';
import { resetAudienceOf, type SearchParams } from '../search-params';
import { Role } from '@up-skills-hub/shared';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.forgot');
  return { title: t('metaTitle') };
}

/**
 * A3 "Forgot password" (FR-AUTH-06). Trainees and employers choose their tab;
 * staff arrive from /admin/login (`?as=staff`) and see no tabs.
 */
export default async function ForgotPasswordPage({ searchParams }: Props) {
  const as = resetAudienceOf(await searchParams);
  const staff = as === Role.ADMIN;
  const t = await getTranslations('Auth');
  return (
    <AuthCardLayout>
      <div className="flex flex-col gap-xl">
        <div className="flex flex-col gap-xs">
          <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t('forgot.title')}</h1>
          <p className="text-body-sm text-on-surface-variant">
            {staff ? t('forgot.staffIntro') : t('forgot.intro')}
          </p>
        </div>
        {staff ? null : (
          <LinkTabs
            label={t('accountType')}
            items={[
              {
                label: t('tabs.trainee'),
                href: '/forgot-password?as=trainee',
                active: as === Role.TRAINEE,
              },
              {
                label: t('tabs.employer'),
                href: '/forgot-password?as=employer',
                active: as === Role.EMPLOYER,
              },
            ]}
          />
        )}
        <ForgotPasswordForm key={as} as={as} action={requestPasswordReset} />
        <BackToLogin as={as} label={t('backToLogin')} />
      </div>
    </AuthCardLayout>
  );
}
