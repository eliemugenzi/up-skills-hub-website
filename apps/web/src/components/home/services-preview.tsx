import { type Service } from '@up-skills-hub/shared';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ServiceTile } from '@/components/services/service-tile';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-HOME-07: services with an icon and one line each, and a link to the Services page. */
export async function ServicesPreview({ services }: { services: Service[] }) {
  const t = await getTranslations('Home.services');
  if (!services.length) return null;
  return (
    <Section tone="alt" aria-labelledby="services-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="services-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => (
          <li key={service.slug}>
            <ServiceTile service={service} />
          </li>
        ))}
      </ul>
      <Link
        href="/services"
        className="inline-flex items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        {t('viewAll')}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Section>
  );
}
