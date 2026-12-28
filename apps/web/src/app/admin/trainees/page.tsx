import { AdminUserStatus } from '@up-skills-hub/shared';
import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { choicesSummary } from '@/components/admin/registrations/registration-format';
import { CreateAccount } from '@/components/admin/trainees/create-account';
import { ImportTrainees } from '@/components/admin/trainees/import-trainees';
import { traineesHref, traineesViewFrom } from '@/components/admin/trainees/trainee-format';
import { TraineeTable } from '@/components/admin/trainees/trainee-table';
import { registrationChoices } from '@/components/applications/registration-choices';
import { programKeywords } from '@/components/courses/program-search';
import { UrlSearch } from '@/components/dashboard/url-search';
import { UrlSelect } from '@/components/dashboard/url-select';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { Pagination } from '@/components/ui/pagination';
import { listRegistrations } from '@/lib/data/admin-registrations';
import { listTrainees } from '@/lib/data/admin-trainees';
import { listTrainers } from '@/lib/data/admin-trainers';
import { getEnrolmentInfo, getInternshipProgram, listCourses } from '@/lib/data/content';
import { toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminTrainees');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Ad2 Trainees & Interns (FR-ADM-01): every trainee and intern account, with
 * filters in the URL, bulk actions, creation (from a confirmed registration
 * or by hand) and CSV import. Each person opens on their own account page.
 */
export default async function TraineesPage({ searchParams }: { searchParams: SearchParams }) {
  const view = traineesViewFrom(await searchParams);
  const [t, categories, list, confirmed, courses, internship, enrolment, trainers] =
    await Promise.all([
      getTranslations('AdminTrainees'),
      getTranslations('CourseCard.categories'),
      listTrainees({
        kind: view.kind ?? undefined,
        status: view.status ?? undefined,
        program: view.program ?? undefined,
        trainer: view.trainer ?? undefined,
        q: view.q || undefined,
        page: view.page,
      }),
      listRegistrations({ status: 'CONFIRMED' }),
      listCourses(),
      getInternshipProgram(),
      getEnrolmentInfo(),
      listTrainers(),
    ]);
  const activeTrainers = trainers.filter(
    (trainer) => trainer.status !== AdminUserStatus.DEACTIVATED,
  );

  const choices = registrationChoices(courses);
  const pickerPrograms = choices.programs.map((course) => ({
    slug: course.slug,
    name: course.name,
    category: course.category,
    duration: course.duration,
    fee: course.fee,
    paymentFrequency: course.paymentFrequency,
    modes: course.modes,
    keywords: programKeywords(course, categories(course.category)),
  }));
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);
  const filtered = Boolean(view.kind || view.status || view.program || view.trainer || view.q);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-md">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <Badge tone="success">{t('activeCount', { count: list.activeCount })}</Badge>
          {list.unassignedCount ? (
            <Link
              href={traineesHref({ ...view, trainer: 'UNASSIGNED', page: 1 })}
              className="rounded-full focus-ring"
            >
              <Badge tone="warning">{t('unassignedCount', { count: list.unassignedCount })}</Badge>
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-sm">
          <ImportTrainees />
          <CreateAccount
            registrations={confirmed.registrations.map((registration) => ({
              id: registration.id,
              fullName: registration.fullName,
              email: registration.email,
              phone: registration.phone,
              track: registration.track,
              choices: choicesSummary(registration.choices),
            }))}
            programs={pickerPrograms}
            languages={choices.languages}
            campus={enrolment.campus}
          />
        </div>
      </div>

      <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-md lg:flex-row lg:flex-wrap lg:items-center">
        <LinkSegments
          label={t('kindLabel')}
          items={([null, 'TRAINEE', 'INTERN'] as const).map((kind) => ({
            label: t(`kinds.${kind ?? 'ALL'}`),
            href: traineesHref({ ...view, kind, page: 1 }),
            active: view.kind === kind,
          }))}
        />
        <div className="grid gap-md sm:grid-cols-2 lg:flex lg:flex-1 lg:flex-wrap lg:items-center">
          <UrlSelect
            id="trainee-program"
            name="program"
            label={t('programFilter')}
            className="lg:w-56"
            options={[
              { value: '', label: t('allPrograms') },
              ...courses.map((course) => ({ value: course.slug, label: course.name })),
              { value: internship.slug, label: t('internshipFilter') },
            ]}
          />
          <UrlSelect
            id="trainee-trainer"
            name="trainer"
            label={t('trainerFilter')}
            className="lg:w-56"
            options={[
              { value: '', label: t('allTrainers') },
              { value: toUrlValue('UNASSIGNED'), label: t('unassignedFilter') },
              ...activeTrainers.map((trainer) => ({ value: trainer.id, label: trainer.name })),
            ]}
          />
          <UrlSelect
            id="trainee-status"
            name="status"
            label={t('statusFilter')}
            className="lg:w-52"
            options={[
              { value: '', label: t('allStatuses') },
              ...(['ACTIVE', 'MUST_CHANGE_PASSWORD', 'DEACTIVATED'] as const).map((status) => ({
                value: toUrlValue(status),
                label: t(`statuses.${status}`),
              })),
            ]}
          />
          <UrlSearch
            id="trainee-search"
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            resetParams={['page']}
            className="w-full sm:col-span-2 lg:min-w-64 lg:flex-1"
          />
        </div>
      </div>

      {list.trainees.length === 0 ? (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={t('emptyTitle')}
          description={filtered ? t('emptySearch') : t('emptyText')}
          action={
            filtered ? (
              <Link
                href="/admin/trainees"
                className={buttonVariants({ variant: 'ghost', size: 'compact' })}
              >
                {t('clearFilters')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <TraineeTable trainees={list.trainees} trainers={activeTrainers} />
          <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
            <p className="text-caption text-on-surface-variant tabular-nums">
              {t('showing', { from, to, total: list.total })}
            </p>
            <Pagination
              page={list.page}
              pageCount={pageCount}
              hrefFor={(page) => traineesHref({ ...view, page })}
              labels={{
                nav: t('pagination.nav'),
                previous: t('pagination.previous'),
                next: t('pagination.next'),
                page: (page) => t('pagination.page', { page }),
                pageOf: (page, count) => t('pagination.pageOf', { page, count }),
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
