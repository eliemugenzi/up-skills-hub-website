import { type SiteContent } from '@up-skills-hub/shared';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Section, SectionHeader } from '@/components/ui/section';
import { mapEmbedUrl, mapLinkUrl } from '@/lib/contact';

/**
 * FR-CNT-01: embedded Google Map of the campus, lazy-loaded, with the address
 * and a link to open it in Maps. A pin label sits behind the iframe so the
 * box still says where we are if the map cannot load.
 */
export async function ContactMap({ contact }: { contact: SiteContent['contact'] }) {
  const t = await getTranslations('Contact.map');
  return (
    <Section
      aria-labelledby="map-title"
      className="lg:py-4xl"
      containerClassName="flex flex-col gap-xl"
    >
      <div className="flex flex-col justify-between gap-md sm:flex-row sm:items-end">
        <SectionHeader
          id="map-title"
          overline={t('overline')}
          title={contact.area ? t('titleIn', { area: contact.area }) : t('title')}
        />
        <div className="flex flex-col gap-xs sm:items-end sm:text-right">
          <address className="text-body-sm text-on-surface-variant not-italic">
            {contact.address}
          </address>
          <a
            href={mapLinkUrl(contact.mapQuery)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('openLabel')}
            className="inline-flex min-h-11 items-center gap-xs self-start rounded-sm text-label text-primary hover:text-primary-hover focus-ring sm:self-end"
          >
            {t('open')}
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
          </a>
        </div>
      </div>
      <div className="relative h-80 w-full overflow-hidden rounded-xl border border-outline bg-surface-alt lg:h-95">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-xs"
        >
          <span className="flex items-center gap-sm rounded-lg border border-outline bg-surface px-lg py-sm shadow-card-hover">
            <span className="size-3 shrink-0 rounded-full border-2 border-primary bg-accent" />
            <span className="text-label text-on-surface">
              {t('pin', { area: contact.area ?? contact.address })}
            </span>
          </span>
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-on-primary">
            <MapPin className="size-4" strokeWidth={1.75} />
          </span>
        </div>
        <iframe
          title={t('iframeTitle')}
          src={mapEmbedUrl(contact.mapQuery)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="relative z-10 size-full border-0"
        />
      </div>
    </Section>
  );
}
