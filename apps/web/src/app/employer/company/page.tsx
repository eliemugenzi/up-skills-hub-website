import { Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CompanyProfileEditor } from '@/components/employer/company-profile-editor';
import { requireRole } from '@/lib/auth/session';
import { getCompanyProfile } from '@/lib/data/employer-company';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CompanyProfile');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** E7 Company profile (FR-EMP-07): what trainees see beside the employer's tasks. */
export default async function CompanyProfilePage() {
  await requireRole(Role.EMPLOYER);
  const [profile, t] = await Promise.all([getCompanyProfile(), getTranslations('CompanyProfile')]);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex max-w-prose flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      <CompanyProfileEditor profile={profile} />
    </div>
  );
}
