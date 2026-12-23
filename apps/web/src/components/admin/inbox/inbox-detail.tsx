import {
  formatDate,
  formatPhone,
  formatRwf,
  INBOX_STATUSES,
  type InboxItemDetail,
} from '@up-skills-hub/shared';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { buttonVariants } from '@/components/ui/button';
import { phoneLinks } from './inbox-format';
import { InboxNotes } from './inbox-notes';
import { InboxStatusControl } from './inbox-status';

const when = (iso: string) => `${formatDate(iso)}, ${kigaliTime(iso)}`;

/**
 * AD10 right column: the full message or request, its status, ways to reply,
 * staff notes and the activity log. Replies happen in the admin's own email,
 * phone or WhatsApp; nothing is sent from here.
 */
export async function InboxDetail({
  item,
  serviceName,
}: {
  item: InboxItemDetail;
  serviceName: string | null;
}) {
  const t = await getTranslations('AdminInbox');
  const contact = item.kind === 'CONTACT';
  const heading = contact ? (item.subject ?? t('noSubject')) : (item.organisation ?? item.fullName);
  const replySubject = contact
    ? t('detail.replySubject', { subject: item.subject ?? '' })
    : t('detail.replySubject', { subject: serviceName ?? '' });
  const phone = item.phone ? phoneLinks(item.phone) : null;
  const statusLabel = (value: string | null) =>
    value && (INBOX_STATUSES as readonly string[]).includes(value)
      ? t(`statuses.${value as (typeof INBOX_STATUSES)[number]}`)
      : value;

  return (
    <article className="flex flex-col gap-xl rounded-lg border border-outline bg-surface p-lg sm:p-xl">
      <header className="flex flex-col gap-md">
        {!contact && serviceName ? (
          <p className="text-overline text-primary uppercase">{serviceName}</p>
        ) : null}
        <h2 className="text-h3 text-on-surface">{heading}</h2>
        <p className="text-body-sm text-on-surface-variant">
          {contact
            ? t('detail.from', { name: item.fullName })
            : t('detail.requestedBy', { name: item.fullName })}
          {' · '}
          {t('detail.received', { when: when(item.createdAt) })}
        </p>
        <InboxStatusControl key={`${item.id}-${item.status}`} id={item.id} status={item.status} />
      </header>

      <dl className="grid grid-cols-1 gap-lg sm:grid-cols-2">
        {!contact ? <Fact label={t('detail.fullName')}>{item.fullName}</Fact> : null}
        {!contact ? (
          <Fact label={t('detail.organisation')}>{item.organisation ?? t('detail.notGiven')}</Fact>
        ) : null}
        <Fact label={t('detail.email')}>
          <a
            href={`mailto:${item.email}`}
            className="text-primary underline-offset-2 hover:underline focus-ring"
          >
            {item.email}
          </a>
        </Fact>
        <Fact label={t('detail.phone')}>
          {item.phone && phone ? (
            <a
              href={`tel:${phone.tel}`}
              className="text-primary underline-offset-2 hover:underline focus-ring"
            >
              {formatPhone(item.phone)}
            </a>
          ) : (
            t('detail.notGiven')
          )}
        </Fact>
        {!contact ? (
          <Fact label={t('detail.budget')}>
            {item.budget !== null ? formatRwf(item.budget) : t('detail.notGiven')}
          </Fact>
        ) : null}
      </dl>

      <section className="flex flex-col gap-sm">
        <h3 className="text-overline text-on-surface-variant uppercase">
          {contact ? t('detail.message') : t('detail.need')}
        </h3>
        <p className="text-body-md whitespace-pre-line break-words text-on-surface">
          {item.message}
        </p>
      </section>

      <div className="flex flex-wrap gap-sm">
        <a
          href={`mailto:${item.email}?subject=${encodeURIComponent(replySubject)}`}
          className={buttonVariants({ variant: 'primary', size: 'compact' })}
        >
          <Mail className="size-5" strokeWidth={1.75} aria-hidden />
          {t('detail.replyByEmail')}
        </a>
        {phone ? (
          <>
            <a
              href={`tel:${phone.tel}`}
              className={buttonVariants({ variant: 'secondary', size: 'compact' })}
            >
              <Phone className="size-5" strokeWidth={1.75} aria-hidden />
              {t('detail.call')}
            </a>
            <a
              href={phone.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'secondary', size: 'compact' })}
            >
              <MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />
              {t('detail.whatsapp')}
            </a>
          </>
        ) : null}
      </div>

      <section className="flex flex-col gap-md border-t border-outline pt-xl">
        <h3 className="text-h4 text-on-surface">{t('detail.notes')}</h3>
        <InboxNotes
          id={item.id}
          notes={item.notes.map((note) => ({ ...note, when: when(note.createdAt) }))}
        />
      </section>

      <section className="flex flex-col gap-md border-t border-outline pt-xl">
        <h3 className="text-h4 text-on-surface">{t('detail.activity')}</h3>
        <ol className="flex flex-col gap-lg">
          {item.activity.map((line) => (
            <li key={line.id} className="flex gap-md">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <div className="flex flex-col gap-xs">
                <span className="text-label text-on-surface">
                  {t.has(`detail.actions.${line.action}`)
                    ? t(`detail.actions.${line.action}`)
                    : t('detail.actions.other', { action: line.action })}
                  {line.detail ? ` (${statusLabel(line.detail)})` : ''}
                </span>
                <span className="text-caption text-on-surface-variant">
                  {when(line.at)}
                  {line.actor ? ` · ${t('detail.by', { name: line.actor })}` : ''}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </article>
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
