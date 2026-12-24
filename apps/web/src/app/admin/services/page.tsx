import { ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ContentHeader } from '@/components/admin/content/content-header';
import { ServiceList } from '@/components/admin/content/service-list';
import { buttonVariants } from '@/components/ui/button';
import { listAdminPartners, listAdminServices } from '@/lib/data/admin-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminContent');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** AD13 Services & partners → Services (FR-SRV-01, FR-ADM-08). */
export default async function AdminServicesPage() {
  const [t, services, partners] = await Promise.all([
    getTranslations('AdminContent'),
    listAdminServices(),
    listAdminPartners(),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ContentHeader
        active="services"
        counts={{ services: services.length, partners: partners.length }}
        action={
          <a
            href="/services"
            target="_blank"
            rel="noopener"
            className={buttonVariants({ variant: 'secondary' })}
          >
            <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
            {t('previewServices')}
            <span className="sr-only"> {t('opensInNewTab')}</span>
          </a>
        }
      />
      <ServiceList services={services} />
    </div>
  );
}
