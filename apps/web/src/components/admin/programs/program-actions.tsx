'use client';

import { type AdminProgramSummary } from '@up-skills-hub/shared';
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import {
  deleteProgramAction,
  duplicateProgramAction,
  moveProgramAction,
  programVisibilityAction,
} from '@/app/admin/programs/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Menu } from '@/components/ui/menu';
import { useToast } from '@/components/ui/toast';

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-120 ease-out hover:bg-surface-alt hover:text-on-surface focus-ring disabled:pointer-events-none disabled:opacity-40';

/**
 * AD5 row actions: Move up/down (within the category), and a "More actions"
 * menu with Edit, Preview, Duplicate, Publish / Unpublish (asks first) and
 * Delete (only when nobody registered; asks first).
 */
export function ProgramActions({
  program,
  position,
}: {
  program: AdminProgramSummary;
  /** Null while the list is filtered: moving works on the full category. */
  position: { index: number; count: number } | null;
}) {
  const t = useTranslations('AdminPrograms.actions');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState<'unpublish' | 'delete' | null>(null);
  const name = program.name;

  const run = (
    work: () => Promise<{ ok: boolean; message?: string; id?: string }>,
    success?: string,
    after?: (result: { id?: string }) => void,
  ) =>
    startTransition(async () => {
      const result = await work();
      setDialog(null);
      if (!result.ok) return notify(result.message ?? '', 'error');
      if (success) notify(success, 'success');
      after?.(result);
    });

  return (
    <div className="flex items-center justify-end gap-xs">
      {position ? (
        <div className="flex items-center" role="group" aria-label={name}>
          <button
            type="button"
            className={iconButton}
            disabled={pending || position.index === 0}
            aria-label={t('moveUp', { name })}
            onClick={() => run(() => moveProgramAction(program.id, 'UP'))}
          >
            <ArrowUp className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
          <button
            type="button"
            className={iconButton}
            disabled={pending || position.index === position.count - 1}
            aria-label={t('moveDown', { name })}
            onClick={() => run(() => moveProgramAction(program.id, 'DOWN'))}
          >
            <ArrowDown className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      ) : null}
      <Menu
        label={t('more', { name })}
        disabled={pending}
        items={[
          {
            label: t('edit'),
            href: `/admin/programs/${program.id}`,
            icon: <Pencil className="size-4" strokeWidth={1.75} aria-hidden />,
          },
          ...(program.published
            ? [
                {
                  label: t('preview'),
                  href: `/courses/${program.slug}`,
                  external: true,
                  icon: <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />,
                },
              ]
            : []),
          {
            label: t('duplicate'),
            icon: <Copy className="size-4" strokeWidth={1.75} aria-hidden />,
            onSelect: () =>
              run(
                () => duplicateProgramAction(program.id),
                t('duplicated', { name }),
                (result) => result.id && router.push(`/admin/programs/${result.id}`),
              ),
          },
          program.published
            ? {
                label: t('unpublish'),
                icon: <EyeOff className="size-4" strokeWidth={1.75} aria-hidden />,
                onSelect: () => setDialog('unpublish'),
              }
            : {
                label: t('publish'),
                icon: <Eye className="size-4" strokeWidth={1.75} aria-hidden />,
                onSelect: () =>
                  run(() => programVisibilityAction(program.id, true), t('published', { name })),
              },
          ...(program.deletable
            ? [
                {
                  label: t('delete'),
                  tone: 'danger' as const,
                  icon: <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />,
                  onSelect: () => setDialog('delete'),
                },
              ]
            : []),
        ]}
      />
      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={t(dialog === 'delete' ? 'deleteDialog.title' : 'unpublishDialog.title', { name })}
        closeLabel={tc('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
              {tc('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() =>
                dialog === 'delete'
                  ? run(() => deleteProgramAction(program.id), t('deleted', { name }))
                  : run(
                      () => programVisibilityAction(program.id, false),
                      t('unpublished', { name }),
                    )
              }
            >
              {pending
                ? tc('working')
                : t(dialog === 'delete' ? 'deleteDialog.confirm' : 'unpublishDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">
          {t(dialog === 'delete' ? 'deleteDialog.text' : 'unpublishDialog.text')}
        </p>
      </Dialog>
    </div>
  );
}
