import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { EmployerRegistrationForm } from '@/components/auth/employer-registration-form';
import { registerEmployer } from '../../actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth.register');
  return { title: t('metaTitle'), description: t('metaDescription') };
}

/** A2 "Register as an Employer" (FR-AUTH-05). */
export default async function RegisterEmployerPage() {
  const t = await getTranslations('Auth.register');
  return (
    <AuthSplitLayout width="wide">
      <EmployerRegistrationForm action={registerEmployer} />
      <p className="border-t border-outline pt-xl text-center text-body-sm text-on-surface-variant">
        {t('alreadyApproved')}{' '}
        <Link
          href="/login?as=employer"
          className="rounded-sm text-primary hover:underline focus-ring"
        >
          {t('logIn')}
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
