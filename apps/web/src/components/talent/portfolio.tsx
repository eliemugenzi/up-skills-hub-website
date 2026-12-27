'use client';

import {
  type MoveDirection,
  type PortfolioProject,
  PORTFOLIO_PROJECTS_MAX,
  type TraineeSkill,
} from '@up-skills-hub/shared';
import { ArrowDown, ArrowUp, ExternalLink, FolderOpen, ImageIcon, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deleteProjectAction, moveProjectAction } from '@/app/trainee/profile/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { ProjectDrawer } from './project-drawer';

/**
 * T2 "Portfolio projects" (FR-TRN-03, FR-PRF-01): cards in the order
 * employers see them, reordered with Move up / Move down (keyboard and
 * phone friendly, instead of the export's drag handles).
 */
export function Portfolio({
  projects,
  skills,
}: {
  projects: PortfolioProject[];
  skills: TraineeSkill[];
}) {
  const t = useTranslations('TraineeProfile.portfolio');
  const [error, setError] = useState<string | null>(null);
  const [pending, startMoving] = useTransition();
  const full = projects.length >= PORTFOLIO_PROJECTS_MAX;

  const move = (id: string, direction: MoveDirection) =>
    startMoving(async () => {
      const result = await moveProjectAction(id, direction);
      setError(result.ok ? null : result.message);
    });

  return (
    <section className="flex flex-col gap-lg" aria-labelledby="portfolio-title">
      <div className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 id="portfolio-title" className="text-h3 text-on-surface">
            {t('title')}
          </h2>
          <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
        </div>
        {projects.length && !full ? <ProjectDrawer skills={skills} /> : null}
      </div>
      {full ? (
        <p className="text-body-sm text-on-surface-variant">
          {t('max', { max: PORTFOLIO_PROJECTS_MAX })}
        </p>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      {projects.length ? (
        <ul className="grid gap-lg sm:grid-cols-2 xl:grid-cols-3" aria-busy={pending}>
          {projects.map((project, index) => (
            <Card as="li" key={project.id} className="flex flex-col overflow-hidden p-0">
              {project.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- the trainee's own private file; next/image cannot fetch it without cookies.
                <img
                  src={project.images[0]}
                  alt={t('imageAlt', { title: project.title })}
                  className="aspect-video w-full bg-surface-alt object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center gap-xs bg-surface-alt text-caption text-on-surface-variant">
                  <ImageIcon className="size-8" strokeWidth={1.75} aria-hidden />
                  {t('noImage')}
                </div>
              )}
              <div className="flex grow flex-col gap-sm p-lg">
                <h3 className="text-h4 text-on-surface">{project.title}</h3>
                <p className="text-body-sm text-on-surface-variant">{project.description}</p>
                {project.technologies.length ? (
                  <ul className="flex flex-wrap gap-xs">
                    {project.technologies.map((skill) => (
                      <li key={skill.id}>
                        <Badge>{skill.name}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {project.link ? (
                  <a
                    href={project.link}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    aria-label={t('visitFor', { title: project.title })}
                    className="mt-auto inline-flex min-h-11 w-fit items-center gap-xs text-label text-primary underline-offset-4 hover:underline focus-ring"
                  >
                    {t('visit')}
                    <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
                  </a>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-xs border-t border-outline p-sm">
                <div className="flex gap-xs">
                  <IconButton
                    label={t('moveUpFor', { title: project.title })}
                    disabled={pending || index === 0}
                    onClick={() => move(project.id, 'UP')}
                  >
                    <ArrowUp className="size-5" strokeWidth={1.75} aria-hidden />
                  </IconButton>
                  <IconButton
                    label={t('moveDownFor', { title: project.title })}
                    disabled={pending || index === projects.length - 1}
                    onClick={() => move(project.id, 'DOWN')}
                  >
                    <ArrowDown className="size-5" strokeWidth={1.75} aria-hidden />
                  </IconButton>
                </div>
                <div className="flex gap-xs">
                  <ProjectDrawer project={project} skills={skills} />
                  <DeleteProject project={project} />
                </div>
              </div>
            </Card>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<FolderOpen className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t('emptyTitle')}
          description={t('emptyText')}
          action={<ProjectDrawer skills={skills} first />}
        />
      )}
    </section>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt hover:text-on-surface focus-ring disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function DeleteProject({ project }: { project: PortfolioProject }) {
  const t = useTranslations('TraineeProfile.portfolio');
  const tDrawer = useTranslations('TraineeProfile.drawer');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startDeleting] = useTransition();

  const remove = () =>
    startDeleting(async () => {
      const result = await deleteProjectAction(project.id);
      if (result.ok) {
        setOpen(false);
        notify(t('deleted'), 'success');
      } else {
        setError(result.message);
      }
    });

  return (
    <>
      <IconButton label={t('deleteFor', { title: project.title })} onClick={() => setOpen(true)}>
        <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
      </IconButton>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('deleteTitle', { title: project.title })}
        closeLabel={tDrawer('close')}
      >
        <div className="flex flex-col gap-lg">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <p className="text-body-md text-on-surface">{t('deleteText')}</p>
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
              {pending ? t('deleting') : t('delete')}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
