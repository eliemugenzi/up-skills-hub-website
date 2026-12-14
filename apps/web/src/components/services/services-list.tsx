import { type Service } from '@up-skills-hub/shared';
import { Layers } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Section } from '@/components/ui/section';
import { ServiceSection } from './service-section';

/** FR-SRV-01: every published service in the Admin's order, or an empty state. */
export async function ServicesList({ services }: { services: Service[] }) {
  if (!services.length) {
    const t = await getTranslations('Services.empty');
    return (
      <Section>
        <EmptyState
          icon={<Layers strokeWidth={1.75} aria-hidden />}
          title={t('title')}
          description={t('text')}
          action={
            <ButtonLink href="/contact" variant="secondary">
              {t('contact')}
            </ButtonLink>
          }
        />
      </Section>
    );
  }
  return (
    <>
      {services.map((service, index) => (
        <ServiceSection key={service.slug} service={service} index={index} />
      ))}
    </>
  );
}
