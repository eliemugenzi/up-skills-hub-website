import { telHref } from '@/lib/contact';
import {
  type AdminDisputeDetail,
  DisputeStatus,
  formatDate,
  formatRwf,
  formatPhone,
} from '@up-skills-hub/shared';
import { Lock, Mail, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { DISPUTE_STATUS_TONES } from '@/components/admin/disputes/dispute-format';
import { ResolveForm } from '@/components/admin/disputes/resolve-form';
import { Transcript } from '@/components/admin/disputes/transcript';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Card } from '@/components/ui/card';
import { getAdminDispute } from '@/lib/data/admin-disputes';

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  return UUID.test(id) ? getAdminDispute(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [dispute, t] = await Promise.all([
    params.then(({ id }) => load(id)),
    getTranslations('AdminDisputes'),
  ]);
  return {
    title: dispute ? t('detail.metaTitle', { title: dispute.task.title }) : t('detail.back'),
    robots: { index: false, follow: false },
  };
}

/**
 * AD14 dispute (FR-HIR-07, FR-ADM-06): the read-only thread, what was
 * claimed, the agreed and recorded amounts, staff-only contact details, and
 * the resolution form while it is open (or the recorded resolution after).
 */
export default async function DisputePage({ params }: Props) {
  const { id } = await params;
  const dispute = await load(id);
  if (!dispute) notFound();
  const t = await getTranslations('AdminDisputes');
  const open = dispute.status === DisputeStatus.OPEN;
  // Withdrawn returns the task to where it was before the dispute.
  const statusBefore = t(`taskStatuses.${dispute.statusBefore}`);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Breadcrumb
        label={t('detail.back')}
        items={[
          { label: t('detail.back'), href: '/admin/disputes' },
          { label: dispute.task.title },
        ]}
      />
      <div className="flex flex-col gap-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-center gap-md">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{dispute.task.title}</h1>
          <Badge tone={DISPUTE_STATUS_TONES[dispute.status]}>
            {open ? t('detail.openBadge') : t('detail.resolvedBadge')}
          </Badge>
        </div>
        <p className="text-caption text-on-surface-variant">
          {t('detail.caseLine', {
            reference: dispute.reference,
            date: formatDate(dispute.openedAt),
          })}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <Transcript dispute={dispute} />

        <div className="flex flex-col gap-xl">
          <Card as="article" className="flex flex-col gap-lg p-lg">
            <div className="flex items-start justify-between gap-md">
              <h2 className="text-h3 text-on-surface">{t('detail.summary')}</h2>
              <Badge tone="warning">{t(`reasons.${dispute.reason}`)}</Badge>
            </div>
            <div className="flex flex-col gap-xs">
              <p className="text-overline text-on-surface-variant uppercase">
                {t('detail.description')}
              </p>
              <p className="text-body-sm whitespace-pre-wrap text-on-surface">
                {dispute.description}
              </p>
              <p className="text-caption text-on-surface-variant">
                {t('detail.openedBy', {
                  name: dispute.openedBy.name,
                  role: t(`roles.${dispute.openedBy.role}`),
                })}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-md rounded-md border border-outline bg-surface-alt p-md">
              <div>
                <dt className="text-caption text-on-surface-variant">{t('detail.agreedBudget')}</dt>
                <dd className="text-label font-semibold text-on-surface tabular-nums">
                  {dispute.agreedBudgetRwf === null ? '—' : formatRwf(dispute.agreedBudgetRwf)}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-on-surface-variant">{t('detail.recordedPaid')}</dt>
                <dd className="text-label font-semibold text-on-surface tabular-nums">
                  {dispute.recordedPaidRwf === null
                    ? t('detail.notRecorded')
                    : formatRwf(dispute.recordedPaidRwf)}
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-sm border-t border-outline pt-md">
              <p className="flex items-center gap-xs text-caption text-on-surface-variant">
                <Lock className="size-4" strokeWidth={1.75} aria-hidden />
                {t('detail.staffOnly')}
              </p>
              {(['employer', 'trainee'] as const).map((side) => (
                <Contact
                  key={side}
                  contact={dispute.contacts[side]}
                  label={t('detail.contact', { name: dispute.contacts[side].name })}
                  none={t('detail.noContact')}
                />
              ))}
            </div>
          </Card>

          <Card as="article" className="flex flex-col gap-lg p-lg">
            <h2 className="text-h3 text-on-surface">{t('detail.resolution')}</h2>
            {open ? (
              <ResolveForm disputeId={dispute.id} statusBefore={statusBefore} />
            ) : (
              <div className="flex flex-col gap-sm text-body-sm text-on-surface">
                <p className="text-label">
                  {t(`resolve.outcomes.${dispute.outcome ?? 'WITHDRAWN'}`)}
                </p>
                {dispute.resolutionNote ? (
                  <p className="whitespace-pre-wrap">{dispute.resolutionNote}</p>
                ) : null}
                <p className="text-caption text-on-surface-variant">
                  {t('detail.resolvedBy', {
                    name: dispute.resolvedBy ?? '—',
                    date: dispute.resolvedAt ? formatDate(dispute.resolvedAt) : '—',
                  })}
                </p>
                <p className="text-caption text-on-surface-variant">
                  {t('detail.taskStatus', { status: t(`taskStatuses.${dispute.taskStatus}`) })}
                </p>
                {dispute.ratingsHidden ? (
                  <p className="text-caption text-on-surface-variant">
                    {t('detail.ratingsHidden')}
                  </p>
                ) : null}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Contact({
  contact,
  label,
  none,
}: {
  contact: AdminDisputeDetail['contacts']['employer'];
  label: string;
  none: string;
}) {
  return (
    <div className="flex flex-col gap-xs rounded-md border border-outline p-md">
      <p className="text-label text-on-surface">{label}</p>
      {contact.email || contact.phone ? (
        <div className="flex flex-wrap gap-x-lg gap-y-xs text-body-sm">
          {contact.email ? (
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-primary hover:underline focus-ring"
            >
              <Mail className="size-4" strokeWidth={1.75} aria-hidden />
              {contact.email}
            </a>
          ) : null}
          {contact.phone ? (
            <a
              href={telHref(contact.phone)}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-primary hover:underline focus-ring"
            >
              <Phone className="size-4" strokeWidth={1.75} aria-hidden />
              {formatPhone(contact.phone)}
            </a>
          ) : null}
        </div>
      ) : (
        <p className="text-caption text-on-surface-variant">{none}</p>
      )}
    </div>
  );
}
