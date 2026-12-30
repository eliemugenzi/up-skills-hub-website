import { telHref } from '@/lib/contact';
import {
  AdminUserStatus,
  EnrolmentStatus,
  formatDate,
  formatRwf,
  type TraineeDetail,
  formatPhone,
} from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import {
  kigaliTime,
  STATUS_TONES as REGISTRATION_TONES,
} from '@/components/admin/registrations/registration-format';
import { TrainerCard } from '@/components/admin/trainers/trainer-card';
import { AccountActions } from '@/components/admin/trainees/account-actions';
import { EnrolmentBadges } from '@/components/admin/trainees/enrolment-badges';
import { InternshipRecord } from '@/components/admin/trainees/internship-record';
import { ACCOUNT_STATUS_TONES, KIND_TONES } from '@/components/admin/trainees/trainee-format';
import { ProgramProgress } from '@/components/admin/trainees/program-progress';
import { MemberId } from '@/components/admin/trainees/trainee-table';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { LinkTabs } from '@/components/ui/link-tabs';
import { getEnrolmentProgress, getInternRecord, getTrainee } from '@/lib/data/admin-trainees';
import { listTrainers } from '@/lib/data/admin-trainers';
import { getSiteContent } from '@/lib/data/content';
import { toUrlValue } from '@/lib/url-enum';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TABS = ['profile', 'program', 'internship', 'registrations', 'payments'] as const;
type Tab = (typeof TABS)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  return UUID.test(id) ? getTrainee(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [trainee, t] = await Promise.all([
    params.then(({ id }) => load(id)),
    getTranslations('AdminTrainees.detail'),
  ]);
  return {
    title: trainee ? t('metaTitle', { name: trainee.fullName }) : t('back'),
    robots: { index: false, follow: false },
  };
}

/**
 * Ad2 trainee detail (FR-ADM-01): one trainee or intern account with its
 * programs and badges, registrations, recorded fees and activity log, and
 * the Admin's actions (edit, reset password, deactivate).
 */
export default async function TraineePage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const trainee = await load(id);
  if (!trainee) notFound();

  const t = await getTranslations('AdminTrainees');
  const internship = trainee.enrolments.find(
    (enrolment) => enrolment.internship && enrolment.status !== EnrolmentStatus.WITHDRAWN,
  );
  const training = trainee.enrolments.some(
    (enrolment) => !enrolment.internship && enrolment.status !== EnrolmentStatus.WITHDRAWN,
  );
  // The Internship tab only for someone with an internship; Program only with training.
  const tabs = TABS.filter(
    (name) => (name !== 'internship' || internship) && (name !== 'program' || training),
  );
  const tab: Tab = tabs.find((name) => name === query.tab) ?? 'profile';
  const href = (name: Tab) =>
    `/admin/trainees/${trainee.id}${name === 'profile' ? '' : `?tab=${name}`}`;
  const payments = trainee.registrations.flatMap((registration) =>
    registration.payment ? [{ registration, payment: registration.payment }] : [],
  );

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <Breadcrumb
        label={t('detail.breadcrumb')}
        items={[{ label: t('detail.back'), href: '/admin/trainees' }, { label: trainee.fullName }]}
      />

      <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        <div className="flex flex-col gap-lg sm:flex-row sm:items-start">
          <Avatar name={trainee.fullName} src={null} size="lg" />
          <div className="flex min-w-0 flex-col gap-sm">
            <div className="flex flex-wrap items-center gap-sm">
              <h1 className="text-h2-mobile text-on-surface lg:text-h3">{trainee.fullName}</h1>
              <MemberId value={trainee.memberId} />
              <Badge tone={KIND_TONES[trainee.kind]}>{t(`kind.${trainee.kind}`)}</Badge>
              <Badge tone={ACCOUNT_STATUS_TONES[trainee.status]}>
                {t(`statuses.${trainee.status}`)}
              </Badge>
            </div>
            <p className="text-body-sm break-words text-on-surface-variant">
              {[
                trainee.programs.join(', '),
                trainee.email,
                trainee.phone && formatPhone(trainee.phone),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {trainee.legacyMemberId ? (
              <p className="text-caption text-on-surface-variant">
                {t('detail.legacyId', { memberId: trainee.legacyMemberId })}
              </p>
            ) : null}
          </div>
        </div>
        <AccountActions
          account={{
            id: trainee.id,
            fullName: trainee.fullName,
            email: trainee.email,
            phone: trainee.phone,
            status: trainee.status,
          }}
        />
      </section>

      <LinkTabs
        label={t('detail.tabsLabel')}
        items={tabs.map((name) => ({
          label: t(`detail.tabs.${name}`),
          href: href(name),
          active: tab === name,
        }))}
      />

      <div className="grid items-start gap-xl lg:grid-cols-3">
        <div className="flex flex-col gap-xl lg:col-span-2">
          {tab === 'profile' ? <Profile trainee={trainee} /> : null}
          {tab === 'program' ? <ProgramTab trainee={trainee} /> : null}
          {tab === 'internship' && internship ? (
            <InternshipRecord
              traineeId={trainee.id}
              record={await getInternRecord(trainee.id, internship.id)}
            />
          ) : null}
          {tab === 'registrations' ? <Registrations trainee={trainee} /> : null}
          {tab === 'payments' ? (
            <Panel title={t('detail.payments')} intro={t('detail.paymentsHelp')}>
              {payments.length ? (
                <div className="overflow-x-auto rounded-lg border border-outline">
                  <table className="w-full text-left text-body-sm">
                    <thead className="bg-surface-alt text-overline text-on-surface-variant uppercase">
                      <tr>
                        <th scope="col" className="px-md py-sm">
                          {t('detail.paymentColumns.fee')}
                        </th>
                        <th scope="col" className="px-md py-sm">
                          {t('detail.paymentColumns.amount')}
                        </th>
                        <th scope="col" className="px-md py-sm">
                          {t('detail.paymentColumns.method')}
                        </th>
                        <th scope="col" className="px-md py-sm">
                          {t('detail.paymentColumns.date')}
                        </th>
                        <th scope="col" className="px-md py-sm">
                          {t('detail.paymentColumns.recorded')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline">
                      {payments.map(({ registration, payment }) => (
                        <tr key={registration.id}>
                          <td className="px-md py-md text-label text-on-surface">
                            {t('detail.registrationFee')}
                          </td>
                          <td className="px-md py-md tabular-nums text-on-surface">
                            {formatRwf(payment.amount)}
                          </td>
                          <td className="px-md py-md text-on-surface">
                            {t(`detail.methods.${payment.method}`)}
                            {payment.reference ? (
                              <span className="block font-mono text-caption text-on-surface-variant">
                                {payment.reference}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-md py-md whitespace-nowrap text-on-surface">
                            {formatDate(payment.paidOn)}
                          </td>
                          <td className="px-md py-md text-on-surface-variant">
                            {payment.recordedBy}
                            <span className="block text-caption">
                              {formatDate(payment.recordedAt)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-body-sm text-on-surface-variant">{t('detail.noPayments')}</p>
              )}
            </Panel>
          ) : null}
        </div>

        <Panel title={t('detail.activity')}>
          {trainee.activity.length ? (
            <ol className="flex flex-col gap-lg">
              {trainee.activity.map((line) => (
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
                      {formatDate(line.at)}, {kigaliTime(line.at)}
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

async function Profile({ trainee }: { trainee: TraineeDetail }) {
  const [t, content, trainers] = await Promise.all([
    getTranslations('AdminTrainees'),
    getSiteContent(),
    listTrainers(),
  ]);
  const stages = content.internship.steps.map((step) => step.title);
  return (
    <>
      <Panel title={t('detail.programs')} intro={t('detail.programsHelp')}>
        <EnrolmentBadges
          traineeId={trainee.id}
          fullName={trainee.fullName}
          enrolments={trainee.enrolments}
          stages={stages}
        />
      </Panel>
      <Panel title={t('detail.trainer')} intro={t('detail.trainerHelp')}>
        <TrainerCard
          assignments={trainee.assignments}
          trainers={trainers.filter((trainer) => trainer.status !== AdminUserStatus.DEACTIVATED)}
        />
      </Panel>
      <Panel title={t('detail.contact')}>
        <dl className="grid gap-lg sm:grid-cols-2">
          <Fact label={t('detail.email')}>
            {trainee.email ? (
              <a
                href={`mailto:${trainee.email}`}
                className="text-primary hover:underline focus-ring"
              >
                {trainee.email}
              </a>
            ) : (
              '—'
            )}
          </Fact>
          <Fact label={t('detail.phone')}>
            {trainee.phone ? (
              <a href={telHref(trainee.phone)} className="text-primary hover:underline focus-ring">
                {formatPhone(trainee.phone)}
              </a>
            ) : (
              '—'
            )}
          </Fact>
          <Fact label={t('detail.created')}>{formatDate(trainee.createdAt)}</Fact>
          <Fact label={t('detail.lastLogin')}>
            {trainee.lastLoginAt
              ? `${formatDate(trainee.lastLoginAt)}, ${kigaliTime(trainee.lastLoginAt)}`
              : t('never')}
          </Fact>
        </dl>
      </Panel>
    </>
  );
}

/** T7 staff side: progress and monthly fees for each training program (not the internship). */
async function ProgramTab({ trainee }: { trainee: TraineeDetail }) {
  const t = await getTranslations('AdminTrainees');
  const training = trainee.enrolments.filter(
    (enrolment) => !enrolment.internship && enrolment.status !== EnrolmentStatus.WITHDRAWN,
  );
  if (!training.length) {
    return (
      <Panel title={t('detail.tabs.program')}>
        <p className="text-body-sm text-on-surface-variant">{t('detail.noTrainingPrograms')}</p>
      </Panel>
    );
  }
  const progress = await Promise.all(
    training.map((enrolment) => getEnrolmentProgress(trainee.id, enrolment.id)),
  );
  return training.map((enrolment, index) => (
    <ProgramProgress
      key={enrolment.id}
      traineeId={trainee.id}
      name={enrolment.optionLabel ?? enrolment.programName}
      progress={progress[index]!}
    />
  ));
}

async function Registrations({ trainee }: { trainee: TraineeDetail }) {
  const t = await getTranslations('AdminTrainees');
  return (
    <Panel title={t('detail.registrations')}>
      {trainee.registrations.length ? (
        <ul className="flex flex-col divide-y divide-outline rounded-lg border border-outline">
          {trainee.registrations.map((registration) => (
            <li
              key={registration.id}
              className="flex flex-col gap-sm p-md sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-xs">
                <span className="text-label text-on-surface">
                  {registration.choices.join(' + ')}
                </span>
                <span className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
                  <Badge tone={REGISTRATION_TONES[registration.status]}>
                    {t(`detail.registrationStatuses.${registration.status}`)}
                  </Badge>
                  {t('detail.submitted', { date: formatDate(registration.createdAt) })}
                </span>
              </div>
              <Link
                href={`/admin/registrations?status=${toUrlValue(registration.status)}&id=${registration.id}`}
                className="text-label text-primary hover:underline focus-ring"
              >
                {t('detail.openRegistration')}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('detail.noRegistrations')}</p>
      )}
    </Panel>
  );
}

function Panel({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <div className="flex flex-col gap-xs">
        <h2 className="text-h4 text-on-surface">{title}</h2>
        {intro ? <p className="text-body-sm text-on-surface-variant">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <dt className="text-caption text-on-surface-variant">{label}</dt>
      <dd className="text-body-md break-words text-on-surface">{children}</dd>
    </div>
  );
}
