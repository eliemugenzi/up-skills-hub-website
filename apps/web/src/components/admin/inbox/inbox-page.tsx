import {
  INBOX_KINDS,
  INBOX_PAGE_SIZE,
  INBOX_STATUSES,
  type InboxKind,
} from '@up-skills-hub/shared';
import { ArrowLeft, Download, Inbox } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { UrlSearch } from '@/components/dashboard/url-search';
import { cn } from '@/lib/cn';
import { getInboxItem, listInbox } from '@/lib/data/admin-inbox';
import { listAdminServices } from '@/lib/data/admin-content';
import { inboxHref, inboxStatusFromUrl, type InboxView } from './inbox-format';
import { InboxDetail } from './inbox-detail';
import { InboxList } from './inbox-list';

export type InboxSearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * AD10 Inbox (FR-ADM-07): contact messages (FR-CNT-02) or service requests
 * (FR-SRV-02), with the open one beside the list. Everything that sets the
 * view (tab, status, search, page, open item) is in the URL. On phones the
 * list and the open item are separate screens.
 */
export async function InboxPage({
  kind,
  searchParams,
}: {
  kind: InboxKind;
  searchParams: InboxSearchParams;
}) {
  const params = await searchParams;
  const page = Number.parseInt(one(params.page) ?? '1', 10);
  const view: InboxView = {
    kind,
    status: inboxStatusFromUrl(one(params.status)),
    q: (one(params.q) ?? '').trim().slice(0, 100),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
  const requestedId = one(params.id) ?? null;

  const [t, list, services] = await Promise.all([
    getTranslations('AdminInbox'),
    listInbox({
      kind,
      status: view.status ?? undefined,
      q: view.q || undefined,
      page: view.page,
    }),
    listAdminServices(),
  ]);
  const serviceNames = new Map(services.map((service) => [service.slug, service.name]));
  // On a wide screen the newest item opens by default; on a phone the list shows first.
  const selectedId = requestedId ?? list.items[0]?.id ?? null;
  const selected = selectedId ? await getInboxItem(selectedId) : null;
  const showDetailOnPhone = requestedId !== null;
  const pageCount = Math.max(1, Math.ceil(list.total / INBOX_PAGE_SIZE));

  const exportParams = new URLSearchParams({ kind });
  if (view.status) exportParams.set('status', view.status);
  if (view.q) exportParams.set('q', view.q);

  const emptyState = (
    <EmptyState
      icon={<Inbox strokeWidth={1.75} aria-hidden />}
      title={t('emptyTitle')}
      description={view.q ? t('emptySearch', { q: view.q }) : t(`emptyText.${kind}`)}
      action={
        view.q ? (
          <Link
            href={inboxHref({ ...view, q: '', page: 1 })}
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
            href={`/api/admin/inbox/export?${exportParams.toString()}`}
            download
            className={buttonVariants({ variant: 'secondary', size: 'compact' })}
          >
            <Download className="size-5" strokeWidth={1.75} aria-hidden />
            {t('exportCsv')}
          </a>
        </div>
        <LinkTabs
          label={t('kindsLabel')}
          items={INBOX_KINDS.map((value) => {
            const fresh = list.counts[value].NEW;
            return {
              label: fresh ? `${t(`kinds.${value}`)} (${fresh})` : t(`kinds.${value}`),
              href: inboxHref({ kind: value, status: null, q: '', page: 1 }),
              active: value === kind,
            };
          })}
        />
        <div className="flex flex-col gap-md lg:flex-row lg:items-center lg:justify-between">
          <LinkSegments
            label={t('statusFilterLabel')}
            items={[null, ...INBOX_STATUSES].map((status) => ({
              label: t(`statuses.${status ?? 'ALL'}`),
              href: inboxHref({ ...view, status, page: 1 }),
              active: view.status === status,
            }))}
          />
          <UrlSearch
            key={kind}
            id="inbox-search"
            label={t('searchLabel')}
            placeholder={t(`searchPlaceholder.${kind}`)}
            resetParams={['id', 'page']}
          />
        </div>
      </div>

      {list.items.length === 0 && !selected ? (
        emptyState
      ) : (
        <div className="grid items-start gap-xl lg:grid-cols-5">
          <div
            className={cn(
              'flex flex-col gap-lg lg:sticky lg:top-lg lg:col-span-2',
              showDetailOnPhone && 'hidden lg:flex',
            )}
          >
            {list.items.length ? (
              <InboxList
                items={list.items}
                view={view}
                selectedId={selectedId}
                serviceNames={serviceNames}
              />
            ) : (
              emptyState
            )}
            <Pagination
              page={view.page}
              pageCount={pageCount}
              hrefFor={(target) => inboxHref({ ...view, page: target })}
              labels={{
                nav: t('pagination.nav'),
                previous: t('pagination.previous'),
                next: t('pagination.next'),
                page: (target) => t('pagination.page', { page: target }),
                pageOf: (target, count) => t('pagination.pageOf', { page: target, count }),
              }}
            />
          </div>
          <div
            className={cn(
              'flex flex-col gap-lg lg:col-span-3',
              !showDetailOnPhone && 'hidden lg:flex',
            )}
          >
            <Link
              href={inboxHref(view)}
              scroll={false}
              className="inline-flex min-h-11 items-center gap-sm self-start rounded-md text-label text-primary focus-ring lg:hidden"
            >
              <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
              {t('backToList')}
            </Link>
            {selected ? (
              <InboxDetail
                item={selected}
                serviceName={serviceNames.get(selected.serviceSlug ?? '') ?? selected.serviceSlug}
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
