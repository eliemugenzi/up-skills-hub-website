import {
  type Deliverable,
  DeliverableStatus,
  EnrolmentStatus,
  formatDate,
  formatRwf,
  type MyInternship,
} from '@up-skills-hub/shared';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  FileText,
  Mail,
  PartyPopper,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { fileSize } from '@/components/messages/messages-format';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { DELIVERABLE_TONES } from './internship-format';
import { SubmitDeliverable } from './submit-deliverable';

const STATUS_TONES = {
  [EnrolmentStatus.ACTIVE]: 'warning',
  [EnrolmentStatus.COMPLETED]: 'success',
  [EnrolmentStatus.WITHDRAWN]: 'neutral',
} as const;

/** I2 header: level, institution, field of study, status, start and length. */
export async function InternshipOverview({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship');
  return (
    <Card className="flex flex-col gap-lg p-lg sm:p-xl">
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          {/* Accounts staff created without a registration have no institution. */}
          {internship.institution ? (
            <span className="text-overline text-secondary uppercase">
              {t('overline')}
              {internship.educationLevel ? ` · ${t(`levels.${internship.educationLevel}`)}` : ''}
            </span>
          ) : null}
          <h2 className="text-h2-mobile text-on-surface lg:text-h2">
            {internship.institution ?? t('overline')}
          </h2>
          {internship.fieldOfStudy ? (
            <p className="text-body-md text-on-surface-variant">{internship.fieldOfStudy}</p>
          ) : null}
        </div>
        <Badge tone={STATUS_TONES[internship.status]}>{t(`status.${internship.status}`)}</Badge>
      </div>
      <ul className="flex flex-wrap gap-x-lg gap-y-sm border-t border-outline pt-md text-body-sm text-on-surface">
        <Fact icon={<Calendar />}>{t('started', { date: formatDate(internship.startedOn) })}</Fact>
        <Fact icon={<Clock />}>
          {internship.durationMonths
            ? t('duration', { months: internship.durationMonths })
            : t('durationUnknown')}
        </Fact>
        {internship.status === EnrolmentStatus.COMPLETED && internship.completedOn ? (
          <Fact icon={<CheckCircle2 />}>
            {t('completedOn', { date: formatDate(internship.completedOn) })}
          </Fact>
        ) : null}
      </ul>
    </Card>
  );
}

/** I2 stage tracker: the internship steps from the site content, with the current one. */
export async function StagesCard({
  internship,
  stages,
}: {
  internship: MyInternship;
  stages: string[];
}) {
  const t = await getTranslations('MyInternship.stages');
  if (!stages.length) return null;
  const completed = internship.status === EnrolmentStatus.COMPLETED;
  const current = completed ? stages.length + 1 : (internship.stage ?? 0);
  return (
    <Card as="article" className="flex flex-col gap-lg p-lg sm:p-xl">
      <div className="flex flex-wrap items-baseline justify-between gap-md">
        <h2 className="text-h4 text-on-surface">{t('title')}</h2>
        <span className="text-label text-primary">
          {completed
            ? t('done', { total: stages.length })
            : internship.stage
              ? t('of', {
                  current: Math.min(internship.stage, stages.length),
                  total: stages.length,
                })
              : null}
        </span>
      </div>
      {!completed && !internship.stage ? (
        <p className="text-body-sm text-on-surface-variant">{t('notStarted')}</p>
      ) : null}
      <ol className="grid grid-cols-2 gap-sm sm:grid-cols-4 xl:grid-cols-7">
        {stages.map((name, index) => {
          const number = index + 1;
          const done = number < current;
          const now = number === current;
          return (
            <li
              key={name}
              aria-current={now ? 'step' : undefined}
              className={cn(
                'flex flex-col gap-xs rounded-md border p-sm sm:min-h-20',
                done && 'border-success-container bg-success-container/40',
                now && 'border-primary bg-primary-container',
                !done && !now && 'border-outline bg-surface-alt',
              )}
            >
              <span className="flex items-center justify-between gap-xs">
                <span
                  className={cn(
                    'text-caption tabular-nums',
                    now ? 'text-primary' : done ? 'text-success' : 'text-on-surface-variant',
                  )}
                >
                  {String(number).padStart(2, '0')}
                </span>
                {done ? (
                  <CheckCircle2 className="size-4 text-success" strokeWidth={1.75} aria-hidden />
                ) : now ? (
                  <CircleDot className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Circle className="size-4 text-outline" strokeWidth={1.75} aria-hidden />
                )}
              </span>
              <span
                className={cn(
                  'text-body-sm',
                  now ? 'text-label text-on-primary-container' : 'text-on-surface',
                )}
              >
                {name}
              </span>
              {done || now ? (
                <span className="sr-only">({done ? t('stateDone') : t('stateCurrent')})</span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** I2 project: waiting for an assignment, or the project with its deliverables. */
export async function ProjectCard({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship.project');
  const active = internship.status === EnrolmentStatus.ACTIVE;
  if (!internship.project) {
    return (
      <Card as="article" className="flex flex-col gap-sm border-dashed p-lg sm:p-xl">
        <span className="text-overline text-secondary uppercase">{t('overline')}</span>
        <h2 className="text-h4 text-on-surface">{t('waitingTitle')}</h2>
        <p className="text-body-sm text-on-surface-variant">{t('waitingText')}</p>
        {internship.mentor?.nextMeeting ? (
          <p className="inline-flex items-center gap-xs text-label text-primary">
            <Calendar className="size-4" strokeWidth={1.75} aria-hidden />
            {t('meeting', { meeting: internship.mentor.nextMeeting })}
          </p>
        ) : null}
      </Card>
    );
  }
  return (
    <Card as="article" className="flex flex-col gap-lg p-lg sm:p-xl">
      <div className="flex flex-col gap-sm">
        <span className="text-overline text-secondary uppercase">{t('overline')}</span>
        <h2 className="text-h3 text-on-surface">{internship.project.title}</h2>
      </div>
      {active ? <SubmitDeliverable deliverables={internship.deliverables} /> : null}
      {internship.project.description ? (
        <p className="text-body-sm whitespace-pre-line text-on-surface-variant">
          {internship.project.description}
        </p>
      ) : null}
      <div className="flex flex-col gap-sm">
        <h3 className="text-label text-on-surface">{t('deliverables')}</h3>
        {internship.deliverables.length ? (
          <ol className="divide-y divide-outline rounded-lg border border-outline">
            {internship.deliverables.map((item, index) => (
              <DeliverableRow key={item.id} item={item} number={index + 1} />
            ))}
          </ol>
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t('noDeliverables')}</p>
        )}
      </div>
    </Card>
  );
}

async function DeliverableRow({ item, number }: { item: Deliverable; number: number }) {
  const t = await getTranslations('MyInternship.project');
  const done = item.status === DeliverableStatus.APPROVED;
  return (
    <li className="flex flex-col gap-xs p-md">
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <span className="flex items-start gap-sm text-body-sm text-on-surface">
          <span
            className={cn(
              'mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-sm border',
              done || item.status === DeliverableStatus.SUBMITTED
                ? 'border-primary bg-primary text-on-primary'
                : 'border-outline',
            )}
            aria-hidden
          >
            {done || item.status === DeliverableStatus.SUBMITTED ? (
              <Check className="size-3.5" strokeWidth={2.5} />
            ) : null}
          </span>
          {number}. {item.title}
        </span>
        <span className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
          {item.dueOn ? t('due', { date: formatDate(item.dueOn) }) : t('noDue')}
          <Badge tone={DELIVERABLE_TONES[item.status]}>{t(`statuses.${item.status}`)}</Badge>
        </span>
      </div>
      {item.submission ? (
        <div className="flex flex-col gap-xs pl-xl text-caption text-on-surface-variant">
          <a
            href={item.submission.fileUrl}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-xs self-start rounded-sm text-primary hover:underline focus-ring"
            aria-label={t('openFile', { name: item.submission.fileName })}
          >
            <FileText className="size-4" strokeWidth={1.75} aria-hidden />
            {t('submittedFile', {
              name: item.submission.fileName,
              size: fileSize(item.submission.fileSize),
            })}
          </a>
          {item.submission.note ? (
            <span>{t('yourNote', { note: item.submission.note })}</span>
          ) : null}
        </div>
      ) : null}
      {item.review?.comment ? (
        <p
          className={cn(
            'ml-xl rounded-md px-sm py-xs text-caption',
            item.status === DeliverableStatus.CHANGES_REQUESTED
              ? 'bg-warning-container text-on-surface'
              : 'bg-surface-alt text-on-surface',
          )}
        >
          {t('mentorComment', { comment: item.review.comment })}
        </p>
      ) : null}
    </li>
  );
}

/** I2 completed state: replaces the submit button once the internship is done. */
export async function CompletedCard({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship.completed');
  return (
    <Card
      as="article"
      className="flex items-start gap-md border-success-container bg-success-container/40 p-lg sm:p-xl"
    >
      <PartyPopper className="size-6 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
      <div className="flex flex-col gap-xs">
        <h2 className="text-h4 text-on-surface">{t('title')}</h2>
        {internship.completedOn ? (
          <p className="text-body-sm text-on-surface-variant">
            {t('text', { date: formatDate(internship.completedOn) })}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

/** I2 mentor: a Team member, with the next meeting and an email link when staff gave one. */
export async function MentorCard({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship.mentor');
  const mentor = internship.mentor;
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:flex-row sm:items-center sm:p-xl">
      {mentor ? (
        <>
          <Avatar name={mentor.name} src={mentor.photoUrl} size="lg" unoptimized />
          <div className="flex flex-1 flex-col gap-xs">
            <span className="text-overline text-secondary uppercase">{t('overline')}</span>
            <h2 className="text-h4 text-on-surface">{mentor.name}</h2>
            <p className="text-body-sm text-on-surface-variant">{mentor.role}</p>
            {mentor.nextMeeting && internship.status === EnrolmentStatus.ACTIVE ? (
              <p className="text-caption text-primary">
                {t('meeting', { meeting: mentor.nextMeeting })}
              </p>
            ) : null}
          </div>
          {mentor.email ? (
            <a
              href={`mailto:${mentor.email}`}
              className={cn(buttonVariants({ variant: 'secondary' }), 'self-start sm:self-center')}
              aria-label={t('messageLabel', { name: mentor.name })}
            >
              <Mail className="size-4" strokeWidth={1.75} aria-hidden />
              {t('message')}
            </a>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col gap-xs">
          <span className="text-overline text-secondary uppercase">{t('overline')}</span>
          <p className="text-body-sm text-on-surface-variant">{t('none')}</p>
        </div>
      )}
    </Card>
  );
}

export async function DocumentsCard({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship.documents');
  const { recommendationLetter, agreementSignedOn } = internship.documents;
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h4 text-on-surface">{t('title')}</h2>
      <dl className="divide-y divide-outline">
        <Row label={t('letter')}>
          <Badge tone={recommendationLetter ? 'success' : 'neutral'}>
            {recommendationLetter ? t('received') : t('missing')}
          </Badge>
        </Row>
        <Row label={t('agreement')}>
          <Badge tone={agreementSignedOn ? 'success' : 'neutral'}>
            {agreementSignedOn
              ? t('signed', { date: formatDate(agreementSignedOn) })
              : t('notSigned')}
          </Badge>
        </Row>
      </dl>
    </Card>
  );
}

export async function InternshipFeesCard({ internship }: { internship: MyInternship }) {
  const t = await getTranslations('MyInternship.fees');
  const { programFee, mentorshipFee, registrationFee } = internship.fees;
  const paid = (paidOn: string | null) => (
    <Badge tone={paidOn ? 'success' : 'neutral'}>{paidOn ? t('paid') : t('notRecorded')}</Badge>
  );
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <div className="flex flex-col gap-xs">
        <h2 className="text-h4 text-on-surface">{t('title')}</h2>
        <p className="text-caption text-on-surface-variant">{t('recorded')}</p>
      </div>
      {programFee || mentorshipFee || registrationFee ? (
        <dl className="divide-y divide-outline">
          {programFee ? (
            <Row label={t('program')}>
              <span className="text-label tabular-nums text-on-surface">
                {formatRwf(programFee.amountRwf)}
              </span>
            </Row>
          ) : null}
          {mentorshipFee ? (
            <Row label={t('mentorship')} amount={formatRwf(mentorshipFee.amountRwf)}>
              {paid(mentorshipFee.paidOn)}
            </Row>
          ) : null}
          {registrationFee ? (
            <Row label={t('registration')} amount={formatRwf(registrationFee.amountRwf)}>
              {paid(registrationFee.paidOn)}
            </Row>
          ) : null}
        </dl>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('unknown')}</p>
      )}
    </Card>
  );
}

function Row({ label, amount, children }: { label: string; amount?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-md py-sm">
      <dt className="flex flex-col text-body-sm text-on-surface">
        {label}
        {amount ? (
          <span className="text-caption tabular-nums text-on-surface-variant">{amount}</span>
        ) : null}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-xs">
      <span className="inline-flex text-primary [&>svg]:size-4 [&>svg]:stroke-[1.75]" aria-hidden>
        {icon}
      </span>
      {children}
    </li>
  );
}
