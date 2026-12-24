'use client';

import { type AdminProgram } from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { programVisibilityAction } from '@/app/admin/programs/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** AD5 Visibility: published or hidden, with the opposite action. Publishing fixes the slug. */
export function ProgramVisibility({ program }: { program: AdminProgram }) {
  const t = useTranslations('AdminPrograms');
  const notify = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const name = program.name;

  const toggle = () =>
    startTransition(async () => {
      const result = await programVisibilityAction(program.id, !program.published);
      if (!result.ok) return notify(result.message, 'error');
      notify(
        t(program.published ? 'actions.unpublished' : 'actions.published', { name }),
        'success',
      );
      router.refresh();
    });

  return (
    <section
      aria-labelledby="program-visibility"
      className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-sm">
        <h2 id="program-visibility" className="text-h4 text-on-surface">
          {t('form.visibility')}
        </h2>
        <div className="flex flex-col items-start gap-xs">
          <Badge tone={program.published ? 'success' : 'neutral'}>
            {t(program.published ? 'list.published' : 'list.hidden')}
          </Badge>
          <span className="text-body-sm text-on-surface-variant">
            {t(program.published ? 'form.published' : 'form.hidden')}
          </span>
        </div>
      </div>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        disabled={pending}
        onClick={toggle}
      >
        {t(program.published ? 'actions.unpublish' : 'actions.publish')}
      </Button>
    </section>
  );
}
