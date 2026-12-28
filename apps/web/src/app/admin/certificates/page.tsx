import { CERTIFICATES_PAGE_SIZE, CertificateStatus, MemberKind } from '@up-skills-hub/shared';
import { Archive, Award, ClipboardCheck, FileSpreadsheet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  certificatesFileHref,
  certificatesHref,
  certificatesQuery,
  certificatesViewFrom,
} from '@/components/admin/certificates/certificate-format';
import { ApprovalDetail } from '@/components/admin/certificates/approval-detail';
import { ApprovalQueue } from '@/components/admin/certificates/approval-queue';
import { CertificatesTable } from '@/components/admin/certificates/certificates-table';
import { GenerateCertificate } from '@/components/admin/certificates/generate-certificate';
import { TrainersOverview } from '@/components/admin/certificates/trainers-overview';
import { UrlSearch } from '@/components/dashboard/url-search';
import { UrlSelect } from '@/components/dashboard/url-select';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { listCertificates } from '@/lib/data/admin-certificates';
import { listTrainers } from '@/lib/data/admin-trainers';
import { adminRequest, adminRequestQueue } from '@/lib/data/certificate-requests';
import { toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminCertificates');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD15 Certificates (FR-CRT-31..37): every certificate with filters in the
 * URL, CSV and ZIP downloads, Generate with a live preview, and per row View,
 * Edit and Revoke/Restore. The Approval queue (FR-CRT-13..15) lists
 * trainer-approved requests and those with no trainer, with the selected one
 * on the right. The Trainers tab shows who reviews which program.
 */
export default async function CertificatesPage({ searchParams }: { searchParams: SearchParams }) {
  const view = certificatesViewFrom(await searchParams);
  const [t, list, trainers, queue] = await Promise.all([
    getTranslations('AdminCertificates'),
    listCertificates(certificatesQuery(view)),
    view.tab === 'trainers' ? listTrainers() : Promise.resolve(null),
    adminRequestQueue(),
  ]);
  const selectedId = view.tab === 'queue' ? (view.request ?? queue[0]?.id ?? null) : null;
  const selected = selectedId ? await adminRequest(selectedId) : null;
  const selectable =
    selected && (selected.status === 'PENDING_APPROVAL' || selected.status === 'PENDING_REVIEW');
  const filtered = Boolean(view.q || view.program || view.kind || view.status || view.period);
  const pageCount = Math.max(1, Math.ceil(list.total / CERTIFICATES_PAGE_SIZE));
  const from = list.total ? (list.page - 1) * CERTIFICATES_PAGE_SIZE + 1 : 0;
  const to = Math.min(list.page * CERTIFICATES_PAGE_SIZE, list.total);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex max-w-prose flex-col gap-xs">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
        </div>
        {view.tab === 'all' ? (
          <div className="flex flex-wrap gap-sm">
            <a
              href={certificatesFileHref('export.csv', view)}
              className={buttonVariants({ variant: 'secondary' })}
            >
              <FileSpreadsheet className="size-5" strokeWidth={1.75} aria-hidden />
              {t('exportCsv')}
            </a>
            <a
              href={certificatesFileHref('download.zip', view)}
              title={t('zipHelp')}
              className={buttonVariants({ variant: 'secondary' })}
            >
              <Archive className="size-5" strokeWidth={1.75} aria-hidden />
              {t('downloadZip')}
            </a>
            <GenerateCertificate />
          </div>
        ) : null}
      </div>

      <LinkTabs
        label={t('tabs.label')}
        items={[
          {
            label: t('tabs.queue'),
            href: certificatesHref({ tab: 'queue' }),
            active: view.tab === 'queue',
            count: queue.length,
          },
          {
            label: t('tabs.all'),
            href: certificatesHref({ ...view, tab: 'all', page: 1 }),
            active: view.tab === 'all',
            count: list.allCount,
          },
          {
            label: t('tabs.trainers'),
            href: certificatesHref({ tab: 'trainers' }),
            active: view.tab === 'trainers',
          },
        ]}
      />

      {view.tab === 'queue' ? (
        queue.length || selected ? (
          <div className="grid gap-xl lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <div className="lg:sticky lg:top-lg lg:self-start">
              {queue.length ? <ApprovalQueue requests={queue} selectedId={selectedId} /> : null}
            </div>
            {selected && selectable ? (
              <ApprovalDetail key={selected.id} request={selected} />
            ) : (
              <EmptyState
                icon={<ClipboardCheck strokeWidth={1.75} aria-hidden />}
                title={t('queue.missingTitle')}
                description={t('queue.missingText')}
              />
            )}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardCheck strokeWidth={1.75} aria-hidden />}
            title={t('queue.emptyTitle')}
            description={t('queue.emptyText')}
          />
        )
      ) : view.tab === 'trainers' && trainers ? (
        <TrainersOverview trainers={trainers} />
      ) : (
        <>
          <search
            aria-label={t('filters.label')}
            className="grid gap-md rounded-lg border border-outline bg-surface p-md sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center"
          >
            <UrlSearch
              id="certificate-search"
              label={t('filters.search')}
              placeholder={t('filters.searchPlaceholder')}
              resetParams={['page']}
              className="w-full sm:col-span-2 lg:min-w-64 lg:flex-1"
            />
            <UrlSelect
              id="certificate-program"
              name="program"
              label={t('filters.program')}
              className="lg:w-56"
              options={[
                { value: '', label: t('filters.allPrograms') },
                ...list.programs.map((program) => ({ value: program.id, label: program.name })),
              ]}
            />
            <UrlSelect
              id="certificate-kind"
              name="kind"
              label={t('filters.kind')}
              className="lg:w-40"
              options={[
                { value: '', label: t('filters.allKinds') },
                ...Object.values(MemberKind).map((kind) => ({
                  value: toUrlValue(kind),
                  label: t(`kinds.${kind}`),
                })),
              ]}
            />
            <UrlSelect
              id="certificate-status"
              name="status"
              label={t('filters.status')}
              className="lg:w-40"
              options={[
                { value: '', label: t('filters.allStatuses') },
                ...Object.values(CertificateStatus).map((status) => ({
                  value: toUrlValue(status),
                  label: t(`statuses.${status}`),
                })),
              ]}
            />
            <UrlSelect
              id="certificate-period"
              name="period"
              label={t('filters.period')}
              className="lg:w-44"
              options={[
                { value: '', label: t('filters.anyTime') },
                { value: '30', label: t('filters.last30') },
                { value: '90', label: t('filters.last90') },
                { value: '365', label: t('filters.last365') },
              ]}
            />
          </search>

          {list.certificates.length === 0 ? (
            <EmptyState
              icon={<Award strokeWidth={1.75} aria-hidden />}
              title={filtered ? t('empty.filteredTitle') : t('empty.title')}
              description={filtered ? t('empty.filteredText') : t('empty.text')}
              action={
                filtered ? (
                  <Link
                    href="/admin/certificates"
                    className={buttonVariants({ variant: 'ghost', size: 'compact' })}
                  >
                    {t('clearFilters')}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <CertificatesTable certificates={list.certificates} />
              <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
                <p className="text-caption text-on-surface-variant tabular-nums">
                  {t('showing', { from, to, total: list.total })}
                </p>
                <Pagination
                  page={list.page}
                  pageCount={pageCount}
                  hrefFor={(page) => certificatesHref({ ...view, page })}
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
        </>
      )}
    </div>
  );
}
