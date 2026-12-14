import { type Service } from '@up-skills-hub/shared';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';

/** Compact service card (FR-HOME-07): icon, name and one line, linking to the Services page. */
export function ServiceTile({ service }: { service: Service }) {
  return (
    <Card as="article" interactive className="relative flex h-full items-start gap-lg">
      <IconCircle>
        <ContentIcon name={service.icon} />
      </IconCircle>
      <div className="flex flex-col gap-xs">
        <h3 className="text-h4 text-on-surface">
          <Link
            href={`/services#${service.slug}`}
            className="rounded-sm focus-ring after:absolute after:inset-0"
          >
            {service.name}
          </Link>
        </h3>
        <p className="text-body-sm text-on-surface-variant">{service.summary}</p>
      </div>
    </Card>
  );
}
