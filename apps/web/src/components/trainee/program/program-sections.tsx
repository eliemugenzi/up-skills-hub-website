import {
  EnrolmentStatus,
  formatDate,
  formatRwf,
  type MyProgram,
  TopicState,
  formatPhone,
} from '@up-skills-hub/shared';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  Download,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { telHref, whatsappHref } from '@/lib/contact';
import { fileSize } from '@/components/messages/messages-format';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { ENROLMENT_TONES, FEE_TONES, monthLabel } from './program-format';

/** T7 header card: category, name, status, where and when, and progress by month. */
export async function ProgramOverview({ program }: { program: MyProgram }) {
  const [t, tc] = await Promise.all([
    getTranslations('MyProgram'),
    getTranslations('CourseCard.categories'),
  ]);
  const completed = program.status === EnrolmentStatus.COMPLETED;
  const total = program.durationMonths;
  const percent = completed ? 100 : total ? Math.round((program.currentMonth / total) * 100) : null;

  return (
    <Card as="article" className="flex flex-col gap-lg p-lg sm:p-xl">
      <div className="flex flex-col-reverse gap-sm sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-xs">
          <span className="text-overline text-secondary uppercase">
            {tc(program.program.category)}
          </span>
          <h2 className="text-h2-mobile text-on-surface lg:text-h2">{program.program.name}</h2>
        </div>
        <Badge tone={ENROLMENT_TONES[program.status]} className="self-start">
          {t(`status.${program.status}`)}
        </Badge>
      </div>

      <ul className="flex flex-wrap gap-x-lg gap-y-sm text-body-sm text-on-surface">
        {program.mode ? (
          <Fact icon={<MapPin />}>
            {program.mode === 'ONSITE' && program.location
              ? t('onsiteAt', { location: program.location })
              : t(`modes.${program.mode}`)}
          </Fact>
        ) : null}
        <Fact icon={<Clock />}>{program.schedule ?? t('scheduleNotSet')}</Fact>
        <Fact icon={<Calendar />}>{t('started', { date: formatDate(program.startedOn) })}</Fact>
        {completed && program.completedOn ? (
          <Fact icon={<CheckCircle2 />}>
            {t('completedOn', { date: formatDate(program.completedOn) })}
          </Fact>
        ) : null}
      </ul>

      <div className="flex flex-col gap-sm">
        <div className="flex items-baseline justify-between gap-md">
          <span id="program-progress" className="text-label text-on-surface">
            {t('progress')}
          </span>
          <span className={cn('text-label', completed ? 'text-success' : 'text-primary')}>
            {completed
              ? t('progressDone')
              : total
                ? t('progressMonth', { current: program.currentMonth, total })
                : t('progressMonthOpen', { current: program.currentMonth })}
          </span>
        </div>
        {percent !== null ? (
          <div
            role="progressbar"
            aria-labelledby="program-progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2.5 overflow-hidden rounded-full bg-surface-alt"
          >
            <div
              className={cn('h-full rounded-full', completed ? 'bg-success' : 'bg-primary')}
              style={{ width: `${percent}%` }}
            />
          </div>
        ) : null}
      </div>
    </Card>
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

const TOPIC_ICONS = {
  [TopicState.COVERED]: (
    <span className="inline-flex size-7 items-center justify-center rounded-full bg-success-container text-success">
      <Check className="size-4" strokeWidth={2} />
    </span>
  ),
  [TopicState.CURRENT]: (
    <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary-container text-primary">
      <CircleDot className="size-4" strokeWidth={1.75} />
    </span>
  ),
  [TopicState.UPCOMING]: (
    <span className="inline-flex size-7 items-center justify-center rounded-full border border-outline text-on-surface-variant">
      <Circle className="size-3.5" strokeWidth={1.75} />
    </span>
  ),
};

const TOPIC_TEXT = {
  [TopicState.COVERED]: 'text-success',
  [TopicState.CURRENT]: 'text-primary',
  [TopicState.UPCOMING]: 'text-on-surface-variant',
};

/** The program's topics, ticked by staff: covered, in progress, upcoming. */
export async function TopicsCard({ program }: { program: MyProgram }) {
  const t = await getTranslations('MyProgram.topics');
  const covered = program.topics.filter((topic) => topic.state === TopicState.COVERED).length;
  const done = program.status === EnrolmentStatus.COMPLETED;
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <h2 className="text-h3 text-on-surface">{done ? t('titleDone') : t('title')}</h2>
        {program.topics.length ? (
          <span className={cn('text-caption', done ? 'text-success' : 'text-on-surface-variant')}>
            {t('count', { covered, total: program.topics.length })}
          </span>
        ) : null}
      </div>
      {program.topics.length ? (
        <ul className="flex flex-col divide-y divide-outline">
          {program.topics.map((topic) => (
            <li key={topic.name} className="flex items-center gap-md py-md">
              <span aria-hidden>{TOPIC_ICONS[topic.state]}</span>
              <span
                className={cn(
                  'flex-1 text-body-md',
                  topic.state === TopicState.UPCOMING
                    ? 'text-on-surface-variant'
                    : 'text-on-surface',
                )}
              >
                {topic.name}
              </span>
              <span className={cn('text-caption', TOPIC_TEXT[topic.state])}>{t(topic.state)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>
      )}
    </Card>
  );
}

/** The course outline PDF the Admin uploaded for the program. */
export async function ResourcesCard({ program }: { program: MyProgram }) {
  const t = await getTranslations('MyProgram.resources');
  const outline = program.outline;
  const size = outline?.sizeBytes ? fileSize(outline.sizeBytes) : null;
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h3 text-on-surface">{t('title')}</h2>
      {outline ? (
        <div className="flex flex-col gap-md rounded-md border border-outline bg-surface-alt p-md sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-md">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
              <FileText className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-label text-on-surface">
                {t('syllabus', { program: program.program.name })}
              </span>
              <span className="text-caption text-on-surface-variant">
                {size && outline.uploadedAt
                  ? t('meta', { size, date: formatDate(outline.uploadedAt) })
                  : size
                    ? t('metaNoDate', { size })
                    : t('pdf')}
              </span>
            </div>
          </div>
          <a
            href={outline.url}
            target="_blank"
            rel="noopener noreferrer"
            download
            className={cn(buttonVariants({ variant: 'secondary', size: 'compact' }), 'shrink-0')}
          >
            <Download className="size-4" strokeWidth={1.75} aria-hidden />
            {t('download')}
          </a>
        </div>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>
      )}
    </Card>
  );
}

/** Notices staff posted for the program, newest first. */
export async function AnnouncementsCard({ program }: { program: MyProgram }) {
  const t = await getTranslations('MyProgram.announcements');
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h3 text-on-surface">{t('title')}</h2>
      {program.announcements.length ? (
        <ul className="flex flex-col divide-y divide-outline">
          {program.announcements.map((item) => (
            <li key={item.id} className="flex flex-col gap-xs py-md first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-sm">
                <h3 className="text-label text-on-surface">{item.title}</h3>
                <time dateTime={item.publishedAt} className="text-caption text-on-surface-variant">
                  {formatDate(item.publishedAt)}
                </time>
              </div>
              <p className="text-body-sm whitespace-pre-line text-on-surface-variant">
                {item.body}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>
      )}
    </Card>
  );
}

/** Monthly fees staff recorded: paid, due, overdue or upcoming, plus the registration fee. */
export async function FeesCard({ program }: { program: MyProgram }) {
  const t = await getTranslations('MyProgram.fees');
  const { fees } = program;
  return (
    <Card as="article" className="flex flex-col gap-md p-lg sm:p-xl">
      <div className="flex flex-col gap-xs">
        <h2 className="text-h3 text-on-surface">{t('title')}</h2>
        <p className="text-h4 text-primary">
          {fees.amountRwf === null
            ? t('unknown')
            : fees.frequency === 'ONCE'
              ? t('once', { amount: formatRwf(fees.amountRwf) })
              : t('perMonth', { amount: formatRwf(fees.amountRwf) })}
        </p>
        <p className="text-caption text-on-surface-variant">{t('recorded')}</p>
      </div>
      {fees.months.length ? (
        <ul className="flex flex-col divide-y divide-outline border-y border-outline">
          {fees.months.map((row) => (
            <li key={row.month} className="flex items-center justify-between gap-md py-md">
              <div className="flex flex-col">
                <span className="text-label text-on-surface">{monthLabel(row.month)}</span>
                <span className="text-caption text-on-surface-variant tabular-nums">
                  {formatRwf(row.amountRwf)}
                  {row.payment ? ` · ${t('paidOn', { date: formatDate(row.payment.paidOn) })}` : ''}
                </span>
              </div>
              <Badge tone={FEE_TONES[row.status]}>
                {t(row.status, { date: formatDate(row.dueOn) })}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>
      )}
      {fees.registrationFee ? (
        <p className="flex items-center justify-between gap-sm rounded-md border border-outline bg-surface-alt px-md py-sm text-caption text-on-surface">
          {t('registration', { amount: formatRwf(fees.registrationFee.amountRwf) })}
          <CheckCircle2 className="size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
        </p>
      ) : null}
    </Card>
  );
}

/** Campus phone and WhatsApp from the site's contact details (AD9). */
export async function HelpCard({
  completed,
  contact,
}: {
  completed: boolean;
  contact: { phone: string; whatsapp: string | null; area?: string };
}) {
  const t = await getTranslations('MyProgram.help');
  const area = contact.area?.split(',')[0]?.trim() || t('areaFallback');
  return (
    <Card className="flex flex-col gap-md p-lg sm:p-xl">
      <h2 className="text-h3 text-on-surface">{t('title')}</h2>
      <p className="text-body-sm text-on-surface-variant">
        {completed ? t('textDone', { area }) : t('text', { area })}
      </p>
      <div className="flex flex-col gap-sm">
        <a
          href={telHref(contact.phone)}
          aria-label={t('call', { phone: formatPhone(contact.phone) })}
          className={buttonVariants({ variant: 'secondary', size: 'compact' })}
        >
          <Phone className="size-4" strokeWidth={1.75} aria-hidden />
          {formatPhone(contact.phone)}
        </a>
        {contact.whatsapp ? (
          <a
            href={whatsappHref(contact.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: 'secondary', size: 'compact' })}
          >
            <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
            {t('whatsapp')}
          </a>
        ) : null}
      </div>
    </Card>
  );
}

/** After graduating: a nudge to fill in the public profile. */
export async function GraduatedPrompt({ program }: { program: MyProgram }) {
  const t = await getTranslations('MyProgram.graduated');
  return (
    <Card
      as="article"
      className="flex flex-col gap-md border-secondary/30 bg-secondary-container p-lg sm:flex-row sm:items-center sm:justify-between sm:p-xl"
    >
      <div className="flex flex-col gap-xs">
        <h2 className="text-h4 text-on-surface">{t('title')}</h2>
        <p className="text-body-sm text-on-surface-variant">
          {t('text', { program: program.program.name })}
        </p>
      </div>
      <Link
        href="/trainee/profile"
        className={cn(buttonVariants({ variant: 'secondary', size: 'compact' }), 'shrink-0')}
      >
        {t('action')}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Card>
  );
}
