import { EnrolmentStatus, Role } from '@up-skills-hub/shared';
import { ExternalLink, GraduationCap } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  CompletedCard,
  DocumentsCard,
  InternshipFeesCard,
  InternshipOverview,
  MentorCard,
  ProjectCard,
  StagesCard,
} from '@/components/trainee/internship/internship-sections';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { requireRole } from '@/lib/auth/session';
import { getSiteContent } from '@/lib/data/content';
import { getMyInternship } from '@/lib/data/my-internship';
import { getMyProfile } from '@/lib/data/talent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyInternship');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/**
 * I2 My internship (FR-INT-01): institution and length, the stage tracker,
 * the project with its deliverables (the intern submits work; staff review
 * it), the mentor, documents and recorded fees. Staff fill it in on the
 * admin trainee page. The certificate comes with later requirements.
 */
export default async function MyInternshipPage() {
  await requireRole(Role.TRAINEE);
  const [t, content, profile, internship] = await Promise.all([
    getTranslations('MyInternship'),
    getSiteContent(),
    getMyProfile(),
    getMyInternship(),
  ]);
  const stages = content.internship.steps.map((step) => step.title);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex flex-wrap items-center justify-between gap-md">
        <h1 className="text-h2 text-on-surface">{t('title')}</h1>
        {profile.isPublic && profile.slug ? (
          <Link
            href={`/talent/${profile.slug}`}
            target="_blank"
            className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-primary hover:underline focus-ring"
          >
            {t('viewPublicProfile')}
            <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="sr-only">{t('newTab')}</span>
          </Link>
        ) : null}
      </header>

      {internship ? (
        <>
          <InternshipOverview internship={internship} />
          <StagesCard internship={internship} stages={stages} />
          <div className="grid items-start gap-xl lg:grid-cols-3">
            <div className="flex flex-col gap-xl lg:col-span-2">
              {internship.status === EnrolmentStatus.COMPLETED ? (
                <CompletedCard internship={internship} />
              ) : null}
              <ProjectCard internship={internship} />
              <MentorCard internship={internship} />
            </div>
            <div className="flex flex-col gap-xl">
              <DocumentsCard internship={internship} />
              <InternshipFeesCard internship={internship} />
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          icon={<GraduationCap className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t('empty.title')}
          description={t('empty.text')}
          action={
            <ButtonLink href="/internship" variant="secondary">
              {t('empty.action')}
            </ButtonLink>
          }
        />
      )}
    </div>
  );
}
