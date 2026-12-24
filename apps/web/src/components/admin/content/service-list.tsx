import { type AdminService } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ContentIcon } from '@/components/ui/content-icon';
import { RowControls } from './row-controls';
import { ServiceDrawer } from './service-drawer';

/** AD13 Services tab: the six services in website order, each with its controls. */
export async function ServiceList({ services }: { services: AdminService[] }) {
  const t = await getTranslations('AdminContent');
  return (
    <div className="flex flex-col gap-md">
      <p className="text-body-sm text-on-surface-variant">{t('services.fixed')}</p>
      <ol aria-label={t('services.listLabel')} className="flex flex-col gap-md">
        {services.map((service, index) => (
          <li
            key={service.slug}
            className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg lg:flex-row lg:items-center"
          >
            <div className="flex min-w-0 flex-1 items-start gap-md">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <ContentIcon name={service.icon} className="size-6" />
              </span>
              <div className="flex min-w-0 flex-col gap-xs">
                <h2 className="text-h4 text-on-surface">{service.name}</h2>
                <p className="text-body-sm text-on-surface-variant">{service.summary}</p>
                <Link
                  href={`/admin/inbox/service-requests?q=${encodeURIComponent(service.slug)}`}
                  className="self-start text-body-sm font-semibold text-primary underline-offset-4 hover:underline focus-ring"
                  aria-label={t('services.requestsLink', { name: service.name })}
                >
                  {t('services.requests', { count: service.requestsThisMonth })}
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-sm">
              <RowControls
                target={{
                  kind: 'service',
                  key: service.slug,
                  name: service.name,
                  visible: service.visible,
                }}
                position={index + 1}
                count={services.length}
              />
              <ServiceDrawer service={service} />
            </div>
          </li>
        ))}
      </ol>
      <p className="text-caption text-on-surface-variant">{t('services.hiddenNote')}</p>
    </div>
  );
}
