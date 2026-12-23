import { type EmployerDetail, formatDate } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { EmployerActions } from '@/components/admin/employers/employer-actions';
import { EmployerFields } from '@/components/admin/employers/employer-fields';
import {
  EMPLOYER_STATUS_TONES,
  EMPLOYER_TYPE_TONES,
} from '@/components/admin/employers/employer-format';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { getEmployer } from '@/lib/data/admin-employers';

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  return UUID.test(id) ? getEmployer(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [employer, t] = await Promise.all([
    params.then(({ id }) => load(id)),
    getTranslations('AdminEmployers.detail'),
  ]);
  return {
    title: employer ? t('metaTitle', { name: employer.name }) : t('back'),
    robots: { index: false, follow: false },
  };
}

/**
 * AD3 employer detail (FR-ADM-02): the request's company details, the review
 * (who approved or rejected it, when and why), the activity log, and the
 * actions that fit its status.
 */
export default async function EmployerPage({ params }: Props) {
  const { id } = await params;
  const employer = await load(id);
  if (!employer) notFound();
  const t = await getTranslations('AdminEmployers');
  const when = (iso: string | null) =>
    iso ? `${formatDate(iso)}, ${kigaliTime(iso)}` : t('never');

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Breadcrumb
        label={t('detail.breadcrumb')}
        items={[{ label: t('detail.back'), href: '/admin/employers' }, { label: employer.name }]}
      />

      <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-lg sm:flex-row sm:items-start">
          <Avatar name={employer.name} src={null} size="lg" />
          <div className="flex min-w-0 flex-col gap-sm">
            <div className="flex flex-wrap items-center gap-sm">
              <h1 className="text-h2-mobile text-on-surface lg:text-h3">{employer.name}</h1>
              <Badge tone={EMPLOYER_TYPE_TONES[employer.type]}>{t(`types.${employer.type}`)}</Badge>
              <Badge tone={EMPLOYER_STATUS_TONES[employer.status]}>
                {t(`statuses.${employer.status}`)}
              </Badge>
            </div>
            <p className="text-caption text-on-surface-variant">
              {t('submitted', {
                date: formatDate(employer.requestedAt),
                time: kigaliTime(employer.requestedAt),
              })}
            </p>
          </div>
        </div>
        <EmployerActions employer={employer} />
      </section>

      <div className="grid items-start gap-xl lg:grid-cols-3">
        <div className="flex flex-col gap-xl lg:col-span-2">
          <Panel title={t('detail.company')}>
            <EmployerFields employer={employer} layout="narrow" />
            <div className="flex flex-col gap-xs rounded-md bg-surface-alt p-md">
              <p className="text-caption text-on-surface-variant">{t('fields.description')}</p>
              <p className="text-body-md whitespace-pre-line text-on-surface">
                {employer.description}
              </p>
            </div>
          </Panel>
          <Panel title={t('detail.review')}>
            <dl className="grid gap-lg sm:grid-cols-2">
              <Fact label={t('fields.requestedOn')}>{when(employer.requestedAt)}</Fact>
              <Review employer={employer} t={t} when={when} />
              <Fact label={t('fields.lastLogin')}>{when(employer.lastLoginAt)}</Fact>
            </dl>
          </Panel>
        </div>

        <Panel title={t('detail.activity')}>
          {employer.activity.length ? (
            <ol className="flex flex-col gap-lg">
              {employer.activity.map((line) => (
                <li key={line.id} className="flex gap-md">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  <div className="flex flex-col gap-xs">
                    <span className="text-label text-on-surface">
                      {t.has(`detail.actions.${line.action}`)
                        ? t(`detail.actions.${line.action}`)
                        : t('detail.actions.other', { action: line.action })}
                      {line.detail ? ` (${line.detail})` : ''}
                    </span>
                    <span className="text-caption text-on-surface-variant">
                      {when(line.at)}
                      {line.actor ? ` · ${t('detail.by', { name: line.actor })}` : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t('detail.noActivity')}</p>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Review({
  employer,
  t,
  when,
}: {
  employer: EmployerDetail;
  t: Awaited<ReturnType<typeof getTranslations<'AdminEmployers'>>>;
  when: (iso: string | null) => string;
}) {
  if (employer.rejectedAt) {
    return (
      <>
        <Fact label={t('fields.rejectedOn')}>{when(employer.rejectedAt)}</Fact>
        <div className="sm:col-span-2">
          <Fact label={t('fields.reason')}>{employer.rejectionReason}</Fact>
        </div>
      </>
    );
  }
  if (employer.approvedAt) {
    return (
      <>
        <Fact label={t('fields.approvedOn')}>{when(employer.approvedAt)}</Fact>
        <Fact label={t('fields.approvedBy')}>{employer.approvedBy ?? '—'}</Fact>
      </>
    );
  }
  return null;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <h2 className="text-h4 text-on-surface">{title}</h2>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <dt className="text-caption text-on-surface-variant">{label}</dt>
      <dd className="text-body-md break-words whitespace-pre-line text-on-surface">{children}</dd>
    </div>
  );
}
