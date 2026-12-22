import { ArrowLeft, ClipboardList, Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { RegistrationDetail } from '@/components/admin/registrations/registration-detail';
import {
  registrationsHref,
  type RegistrationsView,
  STATUS_ORDER,
  statusFromUrl,
  trackFromUrl,
} from '@/components/admin/registrations/registration-format';
import { RegistrationList } from '@/components/admin/registrations/registration-list';
import { RegistrationSearch } from '@/components/admin/registrations/registration-search';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Alert } from '@/components/ui/alert';
import { getRegistration, listRegistrations } from '@/lib/data/admin-registrations';
import { getEnrolmentInfo } from '@/lib/data/content';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminRegistrations');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * Ad7 Registrations (FR-ADM-07): the inbox of registrations from the website
 * by status, with the selected one beside the list. The Admin records the
 * registration fee, confirms, then creates the trainee or intern account.
 * Everything that sets the view (status, track, search, selection) is in
 * the URL. On phones the list and the detail are separate screens.
 */
export default async function RegistrationsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const view: RegistrationsView = {
    status: statusFromUrl(one(params.status)),
    track: trackFromUrl(one(params.track)),
    q: (one(params.q) ?? '').trim().slice(0, 100),
  };
  const requestedId = one(params.id) ?? null;

  const [t, { registrations, counts }, enrolment] = await Promise.all([
    getTranslations('AdminRegistrations'),
    listRegistrations({
      status: view.status,
      track: view.track ?? undefined,
      q: view.q || undefined,
    }),
    getEnrolmentInfo(),
  ]);
  // On a wide screen the first registration opens by default; on a phone the list shows first.
  const selectedId = requestedId ?? registrations[0]?.id ?? null;
  const selected = selectedId ? await getRegistration(selectedId) : null;

  const exportParams = new URLSearchParams({ status: view.status });
  if (view.track) exportParams.set('track', view.track);
  if (view.q) exportParams.set('q', view.q);

  const showDetailOnPhone = requestedId !== null;

  const emptyState = (
    <EmptyState
      icon={<ClipboardList strokeWidth={1.75} aria-hidden />}
      title={t('emptyTitle')}
      description={
        view.q
          ? t('emptySearch', { q: view.q })
          : t('emptyText', { status: t(`statuses.${view.status}`) })
      }
      action={
        view.q ? (
          <Link
            href={registrationsHref({ ...view, q: '' })}
            className={buttonVariants({ variant: 'ghost', size: 'compact' })}
          >
            {t('clearSearch')}
          </Link>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className={cn('flex flex-col gap-xl', showDetailOnPhone && 'hidden lg:flex')}>
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <a
            href={`/api/admin/registrations/export?${exportParams.toString()}`}
            download
            className={buttonVariants({ variant: 'secondary', size: 'compact' })}
          >
            <Download className="size-5" strokeWidth={1.75} aria-hidden />
            {t('exportCsv')}
          </a>
        </div>
        <LinkTabs
          label={t('tabsLabel')}
          items={STATUS_ORDER.map((status) => ({
            label: counts[status]
              ? `${t(`statuses.${status}`)} (${counts[status]})`
              : t(`statuses.${status}`),
            href: registrationsHref({ ...view, status }),
            active: status === view.status,
          }))}
        />
        <div className="flex flex-col gap-md lg:flex-row lg:items-center lg:justify-between">
          <LinkSegments
            label={t('trackLabel')}
            items={[null, ...(['TRAINEE', 'INTERN'] as const)].map((track) => ({
              label: t(`tracks.${track ?? 'ALL'}`),
              href: registrationsHref({ ...view, track }),
              active: view.track === track,
            }))}
          />
          <RegistrationSearch label={t('searchLabel')} placeholder={t('searchPlaceholder')} />
        </div>
      </div>

      {registrations.length === 0 && !selected ? (
        emptyState
      ) : (
        <div className="grid items-start gap-xl lg:grid-cols-5">
          <div
            className={cn(
              'lg:sticky lg:top-lg lg:col-span-2 lg:max-h-screen lg:overflow-y-auto lg:rounded-lg',
              showDetailOnPhone && 'hidden lg:block',
            )}
          >
            {registrations.length ? (
              <RegistrationList registrations={registrations} view={view} selectedId={selectedId} />
            ) : (
              emptyState
            )}
          </div>
          <div
            className={cn(
              'flex flex-col gap-lg lg:col-span-3',
              !showDetailOnPhone && 'hidden lg:flex',
            )}
          >
            <Link
              href={registrationsHref(view)}
              scroll={false}
              className="inline-flex items-center gap-sm self-start rounded-md text-label text-primary focus-ring lg:hidden"
            >
              <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
              {t('backToList')}
            </Link>
            {selected ? (
              <RegistrationDetail
                registration={selected}
                registrationFee={enrolment.registrationFee}
              />
            ) : (
              <Alert tone="info">{requestedId ? t('notFound') : t('selectPrompt')}</Alert>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
