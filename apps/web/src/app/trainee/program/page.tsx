import { EnrolmentStatus, Role } from '@up-skills-hub/shared';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  AnnouncementsCard,
  FeesCard,
  GraduatedPrompt,
  HelpCard,
  ProgramOverview,
  ResourcesCard,
  TopicsCard,
} from '@/components/trainee/program/program-sections';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { requireRole } from '@/lib/auth/session';
import { getSiteContent } from '@/lib/data/content';
import { getMyProgram } from '@/lib/data/my-program';
import { getMyProfile } from '@/lib/data/talent';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyProgram');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * T7 My program (FR-TRN-01): one training program at a time (tabs when
 * there are several): where and when, progress by month, topics covered,
 * the course outline, announcements, recorded fees and campus contacts.
 * The internship has its own page (I2). The certificate comes later.
 */
export default async function MyProgramPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(Role.TRAINEE);
  const query = await searchParams;
  const asked =
    typeof query.enrolment === 'string' && UUID.test(query.enrolment) ? query.enrolment : undefined;
  const [t, content, profile, chosen] = await Promise.all([
    getTranslations('MyProgram'),
    getSiteContent(),
    getMyProfile(),
    getMyProgram(asked),
  ]);
  // An enrolment that isn't theirs (or a stale link) falls back to the first.
  const data = chosen ?? (await getMyProgram());
  const program = data?.program ?? null;
  const completed = program?.status === EnrolmentStatus.COMPLETED;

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

      {asked && !chosen ? <Alert tone="info">{t('notFound')}</Alert> : null}

      {data && data.enrolments.length > 1 ? (
        <LinkSegments
          label={t('programsLabel')}
          className="self-start overflow-x-auto"
          items={data.enrolments.map((item) => ({
            label: item.name,
            href: `/trainee/program?enrolment=${item.enrolmentId}`,
            active: item.enrolmentId === program?.enrolmentId,
          }))}
        />
      ) : null}

      {program ? (
        <>
          <ProgramOverview program={program} />
          {completed ? <GraduatedPrompt program={program} /> : null}
          <div className="grid items-start gap-xl lg:grid-cols-3">
            <div className="flex flex-col gap-xl lg:col-span-2">
              <TopicsCard program={program} />
              <ResourcesCard program={program} />
              {completed ? null : <AnnouncementsCard program={program} />}
            </div>
            <div className="flex flex-col gap-xl">
              <FeesCard program={program} />
              <HelpCard completed={completed} contact={content.contact} />
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          icon={<BookOpen className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t('empty.title')}
          description={t('empty.text')}
          action={
            <ButtonLink href="/courses" variant="secondary">
              {t('empty.action')}
            </ButtonLink>
          }
        />
      )}
    </div>
  );
}
