import { type AdminProject } from '@up-skills-hub/shared';
import { ExternalLink, FolderKanban, ImageOff } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { RowControls } from '@/components/admin/content/row-controls';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DeleteItem } from './delete-item';
import { ProjectDrawer } from './project-drawer';

/** AD12 Projects by trainees: cards in website order with their controls. */
export async function ProjectList({ projects }: { projects: AdminProject[] }) {
  const t = await getTranslations('AdminStories');
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={<FolderKanban className="size-6" strokeWidth={1.75} aria-hidden />}
        title={t('projects.emptyTitle')}
        description={t('projects.emptyText')}
      />
    );
  }
  return (
    <ol aria-label={t('projects.listLabel')} className="grid gap-lg lg:grid-cols-2">
      {projects.map((project, index) => (
        <li
          key={project.id}
          className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface"
        >
          <div className="relative aspect-video bg-surface-alt">
            {project.imageUrl ? (
              <Image
                src={project.imageUrl}
                alt={t('projectDrawer.currentImage')}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-xs text-on-surface-variant">
                <ImageOff className="size-6" strokeWidth={1.75} aria-hidden />
                <span className="text-caption">{t('projects.noScreenshot')}</span>
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-md p-lg">
            <h2 className="text-h4 text-on-surface">{project.title}</h2>
            <ul className="flex flex-wrap gap-xs">
              {project.technologies.map((tech) => (
                <li key={tech}>
                  <Badge tone="skill">{tech}</Badge>
                </li>
              ))}
            </ul>
            <p className="text-body-sm text-on-surface-variant">
              {t('projects.by', {
                names: project.trainees.map((trainee) => trainee.name).join(', '),
              })}
            </p>
            {project.liveUrl ? (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('projects.liveSiteFor', { title: project.title })}
                className="inline-flex min-h-11 items-center gap-xs self-start rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
              >
                {t('projects.liveSite')}
                <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
              </a>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-sm border-t border-outline pt-md">
              <RowControls
                target={{
                  kind: 'project',
                  key: project.id,
                  name: project.title,
                  visible: project.visible,
                }}
                position={index + 1}
                count={projects.length}
              />
              <ProjectDrawer project={project} />
              <DeleteItem kind="project" id={project.id} name={project.title} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
