import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CtaBand } from '@/components/marketing/cta-band';
import { PartnerLogos } from '@/components/marketing/partner-logos';
import { RequestServiceDialog } from '@/components/services/request-service-dialog';
import { ServicesList } from '@/components/services/services-list';
import { ButtonLink } from '@/components/ui/button';
import { Section, SectionHeader } from '@/components/ui/section';
import { getService, listPartners, listServices, orNull } from '@/lib/data/content';
import { requestService } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Services.meta');
  return { title: t('title'), description: t('description') };
}

/**
 * P7 Services (FR-SRV-01) with the P8 "Request a Service" dialog (FR-SRV-02).
 * The dialog is linkable: `?request=<slug>` opens it with that service chosen,
 * and a bare `?request` opens it with no service chosen yet.
 */
export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>;
}) {
  const [t, services, partners, { request }] = await Promise.all([
    getTranslations('Services'),
    listServices(),
    // The page is about services; the partner strip below them is optional.
    orNull(listPartners, 'Partners'),
    searchParams,
  ]);
  const requested = typeof request === 'string' ? request : undefined;
  const selected = requested ? await getService(requested) : null;
  // Open for a known service, or with none chosen yet for a bare `?request`.
  const dialogOpen =
    services.length > 0 && requested !== undefined && (requested === '' || selected !== null);

  return (
    <>
      <Section tone="alt" className="border-b border-outline">
        <SectionHeader
          level={1}
          overline={t('header.overline')}
          title={t('header.title')}
          intro={t('header.intro')}
        />
      </Section>
      <ServicesList services={services} />
      {partners?.length ? <PartnerLogos partners={partners} tone="alt" /> : null}
      {services.length ? (
        <CtaBand title={t('cta.title')} intro={t('cta.intro')}>
          <ButtonLink href="/services?request" scroll={false} surface="dark" className="px-2xl">
            {t('cta.request')}
          </ButtonLink>
        </CtaBand>
      ) : null}
      {dialogOpen ? (
        <RequestServiceDialog
          key={requested}
          services={services.map(({ slug, name }) => ({ slug, name }))}
          selectedSlug={selected?.slug ?? ''}
          action={requestService}
        />
      ) : null}
    </>
  );
}
