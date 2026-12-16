import { type Partner } from '@up-skills-hub/shared';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * P7 "Trusted by" strip (also on Home): each partner's logo on a white tile,
 * 2 / 3 / 4 per row from 360px, 640px and 1024px. A logo links to the
 * partner's site when there is one. Hidden when there are no partners.
 */
export async function PartnerLogos({
  partners,
  tone = 'default',
}: {
  partners: Partner[];
  tone?: 'default' | 'alt';
}) {
  if (!partners.length) return null;
  const t = await getTranslations('Partners');

  return (
    <Section
      tone={tone}
      aria-labelledby="partners-title"
      containerClassName="flex flex-col gap-3xl"
    >
      <SectionHeader id="partners-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-2 gap-md sm:grid-cols-3 sm:gap-lg lg:grid-cols-4">
        {partners.map((partner) => {
          const logo = (
            <Image
              src={partner.logoUrl}
              alt={partner.name}
              fill
              sizes="(min-width: 1024px) 280px, (min-width: 640px) 30vw, 45vw"
              className="object-contain p-md"
            />
          );
          return (
            <li
              key={partner.id}
              className="relative aspect-3/2 min-h-24 overflow-hidden rounded-lg border border-outline bg-surface"
            >
              {partner.websiteUrl ? (
                <a
                  href={partner.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute inset-0 rounded-lg focus-ring"
                >
                  {logo}
                </a>
              ) : (
                logo
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
