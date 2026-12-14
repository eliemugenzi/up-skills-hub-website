import { type SuccessProject } from '@up-skills-hub/shared';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Media } from '@/components/ui/media';

/**
 * FR-STR-03 project card: screenshot, title, short description, technology
 * chips, the trainees who built it (linked to their public profile when they
 * have one) and an optional live link.
 */
export async function ProjectCard({ project }: { project: SuccessProject }) {
  const t = await getTranslations('SuccessStories.projects');
  return (
    <Card as="article" interactive className="flex h-full flex-col overflow-hidden p-0">
      <Media
        src={project.imageUrl}
        alt={project.title}
        ratio="16/9"
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        className="rounded-none border-0 border-b"
      />
      <div className="flex flex-1 flex-col gap-md p-xl">
        <h3 className="text-h4 text-on-surface">{project.title}</h3>
        <p className="text-body-sm text-on-surface-variant">{project.description}</p>
        {project.technologies.length ? (
          <ul className="flex flex-wrap gap-xs">
            {project.technologies.map((tech) => (
              <li key={tech}>
                <Badge tone="skill">{tech}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-md border-t border-outline pt-md">
          <div className="flex flex-col gap-xs">
            <p className="sr-only">{t('builtBy')}</p>
            <ul className="flex flex-col gap-xs">
              {project.trainees.map((trainee) => (
                <li key={trainee.name}>
                  <TraineeName name={trainee.name} profileSlug={trainee.profileSlug} />
                </li>
              ))}
            </ul>
          </div>
          {project.liveUrl ? (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('viewProjectLabel', { title: project.title })}
              className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
            >
              {t('viewProject')}
              <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
            </a>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function TraineeName({ name, profileSlug }: { name: string; profileSlug: string | null }) {
  const avatar = (
    <span aria-hidden>
      <Avatar name={name} src={null} size="sm" />
    </span>
  );
  if (!profileSlug) {
    return (
      <span className="flex items-center gap-sm">
        {avatar}
        <span className="text-body-sm text-on-surface">{name}</span>
      </span>
    );
  }
  return (
    <Link
      href={`/talent/${profileSlug}`}
      className="group flex min-h-11 items-center gap-sm rounded-sm focus-ring"
    >
      {avatar}
      <span className="text-body-sm text-primary underline-offset-2 group-hover:underline">
        {name}
      </span>
    </Link>
  );
}
