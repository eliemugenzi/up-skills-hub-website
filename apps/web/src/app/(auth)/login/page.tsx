import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { LoginForm } from '@/components/auth/login-form';
import { LinkTabs } from '@/components/ui/link-tabs';
import { getSession, safeNext } from '@/lib/auth/session';
import { loginEmployer, loginTrainee } from '../actions';
import { type Audience, audienceOf, first, type SearchParams } from '../search-params';
import { Role } from '@up-skills-hub/shared';
import { toUrlValue } from '@/lib/url-enum';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.login');
  return { title: t('metaTitle'), description: t('metaDescription') };
}

/** A1 login with Trainee / Intern and Employer tabs (FR-AUTH-01, 04, 07, 08). */
export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = first(params.next);
  const user = await getSession();
  if (user) redirect(safeNext(next, user));

  const t = await getTranslations('Auth');
  const as = audienceOf(params);
  const tabHref = (tab: Audience) => {
    const query = new URLSearchParams({ as: toUrlValue(tab) });
    if (next) query.set('next', next);
    return `/login?${query.toString()}`;
  };

  return (
    <AuthSplitLayout>
      <h1 id="login-title" className="text-h2-mobile text-on-surface lg:text-h2">
        {t('login.title')}
      </h1>
      <LinkTabs
        label={t('accountType')}
        items={[
          {
            label: t('tabs.trainee'),
            href: tabHref(Role.TRAINEE),
            active: as === Role.TRAINEE,
          },
          {
            label: t('tabs.employer'),
            href: tabHref(Role.EMPLOYER),
            active: as === Role.EMPLOYER,
          },
        ]}
      />
      <LoginForm
        key={as}
        as={as}
        action={as === Role.TRAINEE ? loginTrainee : loginEmployer}
        next={next}
      />
      <div className="flex flex-col items-center gap-xs border-t border-outline pt-xl text-body-sm text-on-surface-variant">
        <p>
          {t('login.newHere')}{' '}
          <Link href="/register" className="rounded-sm text-primary hover:underline focus-ring">
            {t('login.registerProgram')}
          </Link>
        </p>
        <p>
          {t('login.hiring')}{' '}
          <Link
            href="/register/employer"
            className="rounded-sm text-primary hover:underline focus-ring"
          >
            {t('login.registerEmployer')}
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
