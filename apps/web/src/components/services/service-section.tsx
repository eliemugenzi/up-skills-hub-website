import { type Service } from '@up-skills-hub/shared';
import { CircleCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Media } from '@/components/ui/media';
import { Section } from '@/components/ui/section';
import { cn } from '@/lib/cn';

/**
 * FR-SRV-01: one service as a full-width row (photo beside the text, sides
 * alternating), with its benefits and "Request this service" (FR-SRV-02),
 * which opens the request dialog through `?request=<slug>`. The section id is
 * the slug so Home can link to `/services#<slug>`.
 */
export async function ServiceSection({ service, index }: { service: Service; index: number }) {
  const t = await getTranslations('Services.section');
  const reversed = index % 2 === 1;
  const titleId = `${service.slug}-title`;

  return (
    <Section
      id={service.slug}
      tone={reversed ? 'alt' : 'default'}
      aria-labelledby={titleId}
      className="scroll-mt-18"
    >
      <div className="grid grid-cols-1 items-center gap-3xl lg:grid-cols-12">
        <Media
          src={service.imageUrl}
          alt={t('imageAlt', { name: service.name })}
          className={cn('lg:col-span-6', reversed && 'lg:order-2')}
        />
        <div className={cn('flex flex-col gap-lg lg:col-span-6', reversed && 'lg:order-1')}>
          <IconCircle>
            <ContentIcon name={service.icon} />
          </IconCircle>
          <h2 id={titleId} className="text-h3 text-balance text-on-surface">
            {service.name}
          </h2>
          <p className="text-body-md text-pretty text-on-surface-variant">{service.description}</p>
          {service.benefits.length ? (
            <ul aria-label={t('benefits', { name: service.name })} className="flex flex-col gap-sm">
              {service.benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-sm">
                  <CircleCheck
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <span className="text-body-sm text-on-surface">{benefit}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <ButtonLink
            href={`/services?request=${service.slug}`}
            scroll={false}
            aria-label={`${t('request')}: ${service.name}`}
            className="mt-xs self-start"
          >
            {t('request')}
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
