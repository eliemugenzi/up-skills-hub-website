import { type ProfileChecklist } from '@up-skills-hub/shared';
import { CheckCircle2, Circle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

const ITEMS = [
  'photo',
  'headline',
  'bio',
  'threeSkills',
  'project',
] as const satisfies readonly (keyof ProfileChecklist)[];

/** T6 "Profile strength": a bar and the five things that make a profile strong. */
export async function ProfileStrength({
  strength,
  checklist,
}: {
  strength: number;
  checklist: ProfileChecklist;
}) {
  const t = await getTranslations('TraineeProfile.strength');
  return (
    <Card as="article" className="flex flex-col gap-lg" aria-labelledby="profile-strength">
      <div className="flex items-start justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <h2 id="profile-strength" className="text-h4 text-on-surface">
            {t('title')}
          </h2>
          <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
        </div>
        <p className="text-h3 text-primary" aria-hidden>
          {t('percent', { value: strength })}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={t('label', { value: strength })}
        aria-valuenow={strength}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-surface-alt"
      >
        <div className="h-full rounded-full bg-secondary" style={{ width: `${strength}%` }} />
      </div>
      <ul className="grid gap-sm sm:grid-cols-2 lg:grid-cols-5">
        {ITEMS.map((item) => {
          const done = checklist[item];
          const Icon = done ? CheckCircle2 : Circle;
          return (
            <li
              key={item}
              className={cn(
                'flex min-h-12 items-center gap-sm rounded-md border px-md py-sm text-body-sm',
                done
                  ? 'border-success-container bg-success-container text-success'
                  : 'border-outline bg-surface-alt text-on-surface',
              )}
            >
              <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className={cn(done && 'line-through')}>{t(`items.${item}`)}</span>
              <span className="sr-only">: {done ? t('done') : t('todo')}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
