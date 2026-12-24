import { type AdminPartner } from '@up-skills-hub/shared';
import { Handshake } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/ui/empty-state';
import { DeletePartner } from './delete-partner';
import { PartnerDrawer } from './partner-drawer';
import { RowControls } from './row-controls';

/** AD13 Partners tab: the logos in website order, each with its controls. */
export async function PartnerList({ partners }: { partners: AdminPartner[] }) {
  const t = await getTranslations('AdminContent');
  return (
    <div className="flex flex-col gap-md">
      <p className="rounded-md bg-surface-alt p-md text-body-sm text-on-surface-variant">
        {t('partners.homeCount')}
      </p>
      {partners.length === 0 ? (
        <EmptyState
          icon={<Handshake className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t('partners.emptyTitle')}
          description={t('partners.emptyText')}
        />
      ) : (
        <ol aria-label={t('partners.listLabel')} className="flex flex-col gap-md">
          {partners.map((partner, index) => (
            <li
              key={partner.id}
              className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg lg:flex-row lg:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-lg">
                <div className="relative h-14 w-28 shrink-0">
                  <Image
                    src={partner.logoUrl}
                    alt={t('partnerDrawer.currentLogo')}
                    fill
                    sizes="112px"
                    className="object-contain"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-xs">
                  <h2 className="text-h4 text-on-surface">{partner.name}</h2>
                  <p className="truncate text-body-sm text-on-surface-variant">
                    {partner.websiteUrl
                      ? partner.websiteUrl.replace(/^https?:\/\//, '')
                      : t('partners.noWebsite')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-sm">
                <RowControls
                  target={{
                    kind: 'partner',
                    key: partner.id,
                    name: partner.name,
                    visible: partner.visible,
                  }}
                  position={index + 1}
                  count={partners.length}
                />
                <PartnerDrawer partner={partner} />
                <DeletePartner id={partner.id} name={partner.name} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
