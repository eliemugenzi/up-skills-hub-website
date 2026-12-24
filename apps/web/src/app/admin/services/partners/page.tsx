import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ContentHeader } from '@/components/admin/content/content-header';
import { PartnerDrawer } from '@/components/admin/content/partner-drawer';
import { PartnerList } from '@/components/admin/content/partner-list';
import { listAdminPartners, listAdminServices } from '@/lib/data/admin-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminContent');
  return {
    title: `${t('partnersTitle')} · ${t('metaTitle')}`,
    robots: { index: false, follow: false },
  };
}

/** AD13 Services & partners → Partners: the "Trusted by" logos (FR-ADM-08). */
export default async function AdminPartnersPage() {
  const [services, partners] = await Promise.all([listAdminServices(), listAdminPartners()]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ContentHeader
        active="partners"
        counts={{ services: services.length, partners: partners.length }}
        action={<PartnerDrawer />}
      />
      <PartnerList partners={partners} />
    </div>
  );
}
