import { type SiteContent, formatPhone } from '@up-skills-hub/shared';
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { SocialIcon, socialNetworkNames } from '@/components/brand/social-icon';
import { Card } from '@/components/ui/card';
import { IconCircle } from '@/components/ui/icon-circle';
import { telHref } from '@/lib/contact';

/**
 * FR-CNT-01: phone (click to call), email (click to email), address with
 * opening hours, and social links. All values are admin-editable.
 */
export async function ContactDetails({
  contact,
  social,
}: {
  contact: SiteContent['contact'];
  social: SiteContent['social'];
}) {
  const t = await getTranslations('Contact.details');
  return (
    <div className="flex flex-col gap-lg">
      <h2 className="sr-only">{t('label')}</h2>
      <ul className="flex flex-col gap-lg">
        <DetailCard icon={<Phone strokeWidth={1.75} aria-hidden />} title={t('phone')}>
          <p className="text-body-md text-on-surface tabular-nums">{formatPhone(contact.phone)}</p>
          <div className="flex flex-wrap items-center justify-between gap-md">
            <span className="text-caption text-on-surface-variant">{t('phoneNote')}</span>
            <a
              href={telHref(contact.phone)}
              aria-label={t('callLabel', { phone: formatPhone(contact.phone) })}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
            >
              {t('call')}
              <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
            </a>
          </div>
        </DetailCard>

        <DetailCard icon={<Mail strokeWidth={1.75} aria-hidden />} title={t('email')}>
          <a
            href={`mailto:${contact.email}`}
            className="inline-flex min-h-11 items-center self-start rounded-sm text-body-md break-all text-primary underline-offset-2 hover:underline focus-ring"
          >
            {contact.email}
          </a>
          <span className="text-caption text-on-surface-variant">{t('emailNote')}</span>
        </DetailCard>

        <DetailCard icon={<MapPin strokeWidth={1.75} aria-hidden />} title={t('visit')}>
          <address className="text-body-md text-on-surface not-italic">{contact.address}</address>
          <p className="flex items-start gap-xs pt-xs text-caption text-on-surface-variant">
            <Clock className="mt-px size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
            <span>
              <span className="sr-only">{t('openingHours')}: </span>
              {contact.openingHours}
            </span>
          </p>
        </DetailCard>
      </ul>

      {social.length ? (
        <div className="flex flex-col gap-md pt-sm">
          <h3 className="text-label text-on-surface">{t('social')}</h3>
          <ul className="flex flex-wrap items-center gap-sm">
            {social.map((item) => (
              <li key={item.network}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('socialLink', { network: socialNetworkNames[item.network] })}
                  className="inline-flex size-11 items-center justify-center rounded-md border border-outline bg-surface text-on-surface transition-colors duration-120 ease-out hover:border-primary hover:text-primary focus-ring"
                >
                  <SocialIcon network={item.network} className="size-5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function DetailCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card as="li" className="flex items-start gap-lg">
      <IconCircle className="[&_svg]:size-5">{icon}</IconCircle>
      <div className="flex min-w-0 flex-1 flex-col gap-xs">
        <h3 className="text-h4 text-on-surface">{title}</h3>
        {children}
      </div>
    </Card>
  );
}
