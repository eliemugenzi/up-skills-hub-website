import { type SiteContent } from '@up-skills-hub/shared';
import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Section, SectionHeader } from '@/components/ui/section';
import { mapEmbedUrl, mapLinkUrl } from '@/lib/contact';

/** FR-CNT-01: embedded Google Map of the campus, lazy-loaded, with a link to open it in Maps. */
export async function ContactMap({ contact }: { contact: SiteContent['contact'] }) {
  const t = await getTranslations('Contact.map');
  return (
    <Section aria-labelledby="map-title" containerClassName="flex flex-col gap-xl">
      <div className="flex flex-col justify-between gap-md sm:flex-row sm:items-end">
        <SectionHeader
          id="map-title"
          overline={t('overline')}
          title={t('title')}
          intro={contact.address}
        />
        <a
          href={mapLinkUrl(contact.mapQuery)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('openLabel')}
          className="inline-flex min-h-11 shrink-0 items-center gap-xs self-start rounded-sm text-label text-primary hover:text-primary-hover focus-ring sm:self-auto"
        >
          {t('open')}
          <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
        </a>
      </div>
      <iframe
        title={t('iframeTitle')}
        src={mapEmbedUrl(contact.mapQuery)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-80 w-full rounded-xl border border-outline bg-surface-alt lg:h-95"
      />
    </Section>
  );
}
