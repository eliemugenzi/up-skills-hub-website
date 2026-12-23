import { type ResetTokenStatus, resetTokenSchema, Role } from '@up-skills-hub/shared';
import { ClockAlert, LinkIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AuthCardLayout } from '@/components/auth/auth-card-layout';
import { BackToLogin, loginHrefFor } from '@/components/auth/back-to-login';
import { ResetPasswordPanel } from '@/components/auth/reset-password-panel';
import { ButtonLink } from '@/components/ui/button';
import { IconCircle } from '@/components/ui/icon-circle';
import { serverApi } from '@/lib/api/server';
import { resetPassword } from '../actions';
import { first, type SearchParams } from '../search-params';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.reset');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

async function tokenStatus(token: string | undefined): Promise<ResetTokenStatus['status']> {
  if (!token || !resetTokenSchema.safeParse(token).success) return 'INVALID';
  const api = await serverApi();
  try {
    const { data } = await api.POST('/api/auth/reset-password/check', { body: { token } });
    return data?.status ?? 'INVALID';
  } catch (cause) {
    // API unreachable: show the form rather than wrongly calling the link invalid.
    // Submitting reports the failure, and the API checks the token again then.
    console.error('Reset link check failed: the API did not answer.', cause);
    return 'VALID';
  }
}

/**
 * A3 "Set a new password" from an emailed link (FR-AUTH-06), or the expired
 * / invalid state when the link cannot be used. The token is checked first,
 * so nobody types a new password into a dead link.
 */
export default async function ResetPasswordPage({ searchParams }: Props) {
  const params = await searchParams;
  const token = first(params.token);
  // `for=staff` only picks the right login page; the token decides the account.
  const staff = first(params.for) === 'staff';
  const [status, t] = await Promise.all([tokenStatus(token), getTranslations('Auth')]);

  if (status === 'VALID' && token) {
    return (
      <AuthCardLayout>
        <ResetPasswordPanel
          token={token}
          action={resetPassword}
          loginHref={loginHrefFor(staff ? Role.ADMIN : undefined)}
        />
      </AuthCardLayout>
    );
  }

  const expired = status === 'EXPIRED';
  return (
    <AuthCardLayout>
      <div className="flex flex-col items-center gap-lg text-center">
        <IconCircle size="lg" tone="soft">
          {expired ? (
            <ClockAlert strokeWidth={1.75} aria-hidden />
          ) : (
            <LinkIcon strokeWidth={1.75} aria-hidden />
          )}
        </IconCircle>
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">
          {expired ? t('reset.expiredTitle') : t('reset.invalidTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant">
          {expired ? t('reset.expiredText') : t('reset.invalidText')}
        </p>
        <ButtonLink href={staff ? '/forgot-password?as=staff' : '/forgot-password'} fullWidth>
          {t('reset.requestNew')}
        </ButtonLink>
        <BackToLogin as={staff ? Role.ADMIN : undefined} label={t('backToLogin')} />
      </div>
    </AuthCardLayout>
  );
}
