import { telHref } from '@/lib/contact';
import {
  formatDate,
  formatRwf,
  MemberKind,
  type RegistrationDetail as Registration,
  RegistrationStatus,
  formatPhone,
} from '@up-skills-hub/shared';
import { Eye, FileText, MapPin } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { FilePreview } from '@/components/ui/file-preview';
import { countryName } from '@/lib/countries';
import { cn } from '@/lib/cn';
import { RecordPayment } from './record-payment';
import { RegistrationActions } from './registration-actions';
import { choicesSummary, kigaliTime, STATUS_TONES, TRACK_TONES } from './registration-format';
import { RegistrationNotes } from './registration-notes';

const fileUrl = (id: string, field: 'paymentProof' | 'recommendationLetter') =>
  `/api/admin/registrations/${id}/files/${field}`;

const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf' } as const;

/** "aline-uwase-payment-proof.pdf" */
function downloadName(fullName: string, what: string, type: keyof typeof EXTENSIONS) {
  const slug = fullName
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
  return `${slug || 'registration'}-${what}.${EXTENSIONS[type]}`;
}

/**
 * Ad7 right column: everything the applicant sent, the payment check, staff
 * notes and the next step. Contact details are shown to admins only; this
 * page is behind the admin role (FR-AUTH-08) and the API checks it again.
 */
export async function RegistrationDetail({
  registration,
  registrationFee,
}: {
  registration: Registration;
  registrationFee: number;
}) {
  const t = await getTranslations('AdminRegistrations');
  const tr = await getTranslations('Registration');
  const common = await getTranslations('Common');
  const { id, status, payment } = registration;
  const intern = registration.track === MemberKind.INTERN;
  const feeLabel = formatRwf(payment?.amount ?? registrationFee);

  return (
    <article
      aria-labelledby={`registration-${id}`}
      className="flex flex-col gap-xl rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <header className="flex flex-col gap-xs border-b border-outline pb-xl">
        <div className="flex flex-wrap items-center gap-sm">
          <h2 id={`registration-${id}`} className="text-h3 text-on-surface">
            {registration.fullName}
          </h2>
          <Badge tone={TRACK_TONES[registration.track]}>{t(`tracks.${registration.track}`)}</Badge>
          <Badge tone={STATUS_TONES[status]} className="ml-auto">
            {t(`statuses.${status}`)}
          </Badge>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          {t('submitted', {
            date: formatDate(registration.createdAt),
            time: kigaliTime(registration.createdAt),
          })}
        </p>
      </header>

      <section
        aria-labelledby={`payment-${id}`}
        className="flex flex-col gap-lg rounded-lg border border-outline bg-surface-alt p-lg"
      >
        <div className="flex flex-wrap items-start justify-between gap-sm">
          <div>
            <h3 id={`payment-${id}`} className="text-h4 text-on-surface">
              {t('payment.title')}
            </h3>
            <p className="text-body-sm text-on-surface-variant">
              {t('payment.fee', { fee: formatRwf(registrationFee) })}
              {payment ? null : ` · ${t('payment.pending')}`}
            </p>
          </div>
          <Badge tone={payment ? 'success' : 'warning'}>
            {payment ? t('payment.verified') : t('payment.unverified')}
          </Badge>
        </div>

        {payment ? (
          <dl className="grid gap-xs text-body-sm text-on-surface">
            <dt className="sr-only">{t('paymentDialog.amount')}</dt>
            <dd className="text-label">
              {t('payment.recorded', {
                amount: formatRwf(payment.amount),
                method: t(`paymentDialog.methods.${payment.method}`),
              })}
              {payment.reference
                ? ` · ${t('payment.reference', { reference: payment.reference })}`
                : null}
            </dd>
            <dt className="sr-only">{t('paymentDialog.paidOn')}</dt>
            <dd>{t('payment.paidOn', { date: formatDate(payment.paidOn) })}</dd>
            <dd className="text-caption text-on-surface-variant">
              {t('payment.recordedBy', {
                name: payment.recordedBy,
                date: formatDate(payment.recordedAt),
              })}
            </dd>
          </dl>
        ) : null}

        <div className="flex flex-col gap-md sm:flex-row sm:items-center sm:justify-between">
          {registration.files.paymentProof ? (
            <FilePreview
              src={fileUrl(id, 'paymentProof')}
              contentType={registration.files.paymentProof.contentType}
              title={t('payment.proofTitle', { name: registration.fullName })}
              downloadName={downloadName(
                registration.fullName,
                'payment-proof',
                registration.files.paymentProof.contentType,
              )}
              className="flex items-center gap-md rounded-md border border-outline bg-surface p-sm pr-lg text-left hover:border-outline-strong focus-ring"
            >
              <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface-alt">
                {registration.files.paymentProof.contentType === 'application/pdf' ? (
                  <FileText className="size-6 text-primary" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Image
                    src={fileUrl(id, 'paymentProof')}
                    alt=""
                    fill
                    unoptimized
                    sizes="64px"
                    className="object-cover"
                  />
                )}
              </span>
              <span className="flex flex-col">
                <span className="inline-flex items-center gap-xs text-label text-primary">
                  {t('payment.openProof')}
                  <Eye className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="text-caption text-on-surface-variant">
                  {t('payment.uploaded')}
                </span>
              </span>
            </FilePreview>
          ) : status === RegistrationStatus.NEW ? (
            <p className="text-body-sm text-on-surface-variant">{t('payment.noProof')}</p>
          ) : null}
          {status === RegistrationStatus.NEW ? (
            <RecordPayment
              registrationId={id}
              title={`${registration.fullName} · ${choicesSummary(registration.choices)}`}
              buttonLabel={t('actions.recordPayment', { fee: formatRwf(registrationFee) })}
              defaultAmount={registrationFee}
            />
          ) : null}
        </div>

        {intern ? (
          registration.files.recommendationLetter ? (
            <FilePreview
              src={fileUrl(id, 'recommendationLetter')}
              contentType={registration.files.recommendationLetter.contentType}
              title={t('payment.letterTitle', { name: registration.fullName })}
              downloadName={downloadName(
                registration.fullName,
                'recommendation-letter',
                registration.files.recommendationLetter.contentType,
              )}
              className="inline-flex min-h-11 items-center gap-sm self-start rounded-md text-label text-primary focus-ring"
            >
              <FileText className="size-5" strokeWidth={1.75} aria-hidden />
              {t('payment.openLetter')}
              <Eye className="size-4" strokeWidth={1.75} aria-hidden />
            </FilePreview>
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t('payment.noLetter')}</p>
          )
        ) : null}
      </section>

      <Section title={t('about')}>
        <Facts>
          <Fact label={t('email')}>
            <a
              href={`mailto:${registration.email}`}
              className="text-primary underline-offset-2 hover:underline focus-ring"
            >
              {registration.email}
            </a>
          </Fact>
          <Fact label={t('phone')}>
            <a
              href={telHref(registration.phone)}
              className="text-primary underline-offset-2 hover:underline focus-ring"
            >
              {formatPhone(registration.phone)}
            </a>
          </Fact>
          <Fact label={t('gender')}>{tr(`genders.${registration.gender}`)}</Fact>
          <Fact label={t('country')}>{countryName(registration.country)}</Fact>
          <Fact label={t('homeAddress')} wide>
            {registration.homeAddress}
          </Fact>
        </Facts>
      </Section>

      <Section title={t('education')}>
        <Facts columns={3}>
          <Fact label={t('school')}>{registration.institution}</Fact>
          <Fact label={t('fieldOfStudy')}>{registration.fieldOfStudy}</Fact>
          {intern ? (
            <Fact label={t('internshipArea')}>
              {registration.internshipTrack
                ? `${common(`internshipTracks.${registration.internshipTrack}`)} (${registration.internshipTrack})`
                : t('internshipAreaMissing')}
            </Fact>
          ) : null}
          <Fact label={t('level')}>{tr(`education.${registration.educationLevel}`)}</Fact>
          <Fact label={t('laptop')}>{registration.hasLaptop ? t('yes') : t('no')}</Fact>
        </Facts>
      </Section>

      <Section title={t('whatToLearn')}>
        <ul className="flex flex-wrap gap-sm">
          {registration.choices.map((choice) => (
            <li key={`${choice.programSlug}-${choice.optionSlug ?? ''}`}>
              <Badge tone="skill" className="h-auto min-h-8 flex-wrap gap-x-sm py-xs text-label">
                <span>{choice.optionLabel ?? choice.programName}</span>
                {choice.mode ? (
                  <span className="inline-flex items-center gap-xs font-normal">
                    <MapPin className="size-3.5" strokeWidth={1.75} aria-hidden />
                    {t(`modes.${choice.mode}`)}
                  </span>
                ) : null}
                {choice.fee !== null ? (
                  <span className="font-normal">{formatRwf(choice.fee)}</span>
                ) : null}
              </Badge>
            </li>
          ))}
        </ul>
      </Section>

      <Facts>
        <Fact label={t('heardFrom')}>
          {registration.referralSource
            ? tr(`referrals.${registration.referralSource}`)
            : t('notSaid')}
        </Fact>
        <Fact label={t('agreement')}>
          {t('acceptedOn', { date: formatDate(registration.consentAt) })}
        </Fact>
      </Facts>

      {registration.message ? (
        <Section title={t('questions')}>
          <blockquote className="rounded-md border border-outline bg-surface-alt p-lg text-body-md text-on-surface whitespace-pre-line">
            {registration.message}
          </blockquote>
        </Section>
      ) : null}

      <RegistrationNotes
        key={`notes-${id}`}
        registrationId={id}
        initial={registration.internalNotes}
      />

      <RegistrationActions
        key={`actions-${id}`}
        registration={{
          id,
          status,
          track: registration.track,
          fullName: registration.fullName,
          email: registration.email,
          memberId: registration.memberId,
          internshipTrack: registration.internshipTrack,
          nextMemberId: registration.nextMemberId,
          trainerPlan: registration.trainerPlan,
        }}
        feeLabel={feeLabel}
      />
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-md">
      <h3 className="text-overline text-on-surface-variant uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Facts({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-lg sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {children}
    </dl>
  );
}

function Fact({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-xs', wide && 'sm:col-span-2')}>
      <dt className="text-caption text-on-surface-variant">{label}</dt>
      <dd className="text-body-md break-words text-on-surface">{children}</dd>
    </div>
  );
}
