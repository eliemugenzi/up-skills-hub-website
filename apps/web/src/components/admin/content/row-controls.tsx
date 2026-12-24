'use client';

import { ArrowDown, ArrowUp, Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import {
  movePartnerAction,
  moveServiceAction,
  partnerVisibilityAction,
  serviceVisibilityAction,
} from '@/app/admin/services/actions';
import { moveTeamMemberAction, teamVisibilityAction } from '@/app/admin/content/actions';
import {
  moveProjectAction,
  moveStoryAction,
  projectVisibilityAction,
  storyVisibilityAction,
} from '@/app/admin/stories/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** Which row: a service by its slug; a partner, team member (AD9), story or project (AD12) by id. */
export type ContentRowTarget = {
  kind: 'service' | 'partner' | 'team' | 'story' | 'project';
  key: string;
  name: string;
  visible: boolean;
};

const actions = {
  service: { move: moveServiceAction, visibility: serviceVisibilityAction },
  partner: { move: movePartnerAction, visibility: partnerVisibilityAction },
  team: { move: moveTeamMemberAction, visibility: teamVisibilityAction },
  story: { move: moveStoryAction, visibility: storyVisibilityAction },
  project: { move: moveProjectAction, visibility: projectVisibilityAction },
} as const;

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-120 ease-out hover:bg-surface-alt hover:text-on-surface focus-ring disabled:pointer-events-none disabled:opacity-40';

/**
 * AD13 row controls: Move up / Move down (saved at once; keyboard and phone
 * friendly, instead of the export's drag handle), and whether the item is on
 * the website, shown as a badge with a worded Hide / Show button.
 */
export function RowControls({
  target,
  position,
  count,
  canMove = true,
  canShow = true,
}: {
  target: ContentRowTarget;
  position: number;
  count: number;
  /** False while the list is filtered: moving works on the full list. */
  canMove?: boolean;
  /** False when a hidden item may not be shown yet (an AD12 story without consent). */
  canShow?: boolean;
}) {
  const t = useTranslations('AdminContent');
  const notify = useToast();
  const [pending, startTransition] = useTransition();
  const values = { name: target.name };

  const run = (work: () => Promise<{ ok: boolean; message?: string }>, success?: string) =>
    startTransition(async () => {
      const result = await work();
      if (!result.ok) notify(result.message ?? '', 'error');
      else if (success) notify(success, 'success');
    });

  const move = (direction: 'UP' | 'DOWN') =>
    run(() => actions[target.kind].move(target.key, direction));
  const setVisible = (visible: boolean) =>
    run(
      () => actions[target.kind].visibility(target.key, visible),
      t(visible ? 'shownToast' : 'hiddenToast', values),
    );

  return (
    <div className="flex flex-wrap items-center gap-sm">
      {canMove ? (
        <div
          className="flex items-center"
          role="group"
          aria-label={t('position', { position, count })}
        >
          <button
            type="button"
            className={iconButton}
            disabled={pending || position === 1}
            aria-label={t('moveUp', values)}
            onClick={() => move('UP')}
          >
            <ArrowUp className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
          <button
            type="button"
            className={iconButton}
            disabled={pending || position === count}
            aria-label={t('moveDown', values)}
            onClick={() => move('DOWN')}
          >
            <ArrowDown className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      ) : null}
      <Badge tone={target.visible ? 'success' : 'neutral'}>
        {target.visible ? t('visible') : t('hidden')}
      </Badge>
      {target.visible || canShow ? (
        <Button
          type="button"
          variant="ghost"
          size="compact"
          disabled={pending}
          aria-label={t(target.visible ? 'hideFor' : 'showFor', values)}
          onClick={() => setVisible(!target.visible)}
        >
          {target.visible ? (
            <EyeOff className="size-5" strokeWidth={1.75} aria-hidden />
          ) : (
            <Eye className="size-5" strokeWidth={1.75} aria-hidden />
          )}
          {target.visible ? t('hide') : t('show')}
        </Button>
      ) : null}
    </div>
  );
}
