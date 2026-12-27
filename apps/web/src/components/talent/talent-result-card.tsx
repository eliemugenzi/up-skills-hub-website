import { MemberKind, type TalentCard } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { talentProgramLabel } from './talent-program';

/**
 * A Browse Talent card (M1, FR-TAL-01): photo, name, headline, top skills,
 * program and tasks, rating or "New talent", and View profile. Never phone,
 * email or the member ID (FR-PRF-02).
 */
export function TalentResultCard({ talent }: { talent: TalentCard }) {
  const t = useTranslations('Talent');
  const tProgram = useTranslations('Talent.program');
  const program = talentProgramLabel(talent.program, talent.kind, tProgram);
  const extra = talent.skillCount - talent.skills.length;
  const details = [program, t('card.tasks', { count: talent.completedTasks })].filter(Boolean);
  return (
    <article className="flex flex-col items-center gap-md rounded-lg border border-outline bg-surface p-lg text-center">
      {/* Profile photos are checked on every request, so a hidden profile's photo stops at once. */}
      <Avatar name={talent.fullName} src={talent.photoUrl} size="lg" unoptimized />
      <div className="flex flex-col items-center gap-xs">
        <h3 className="flex flex-wrap items-center justify-center gap-sm text-h4 text-on-surface">
          {talent.fullName}
          {talent.kind === MemberKind.INTERN ? (
            <Badge tone="growth">{t('card.intern')}</Badge>
          ) : null}
        </h3>
        {talent.headline ? (
          <p className="text-body-sm text-on-surface-variant">{talent.headline}</p>
        ) : null}
      </div>
      <ul className="flex flex-wrap justify-center gap-xs">
        {talent.skills.map((skill) => (
          <li key={skill.id}>
            <Badge tone="skill">{skill.name}</Badge>
          </li>
        ))}
        {extra > 0 ? (
          <li>
            <Badge>{t('card.moreSkills', { count: extra })}</Badge>
          </li>
        ) : null}
      </ul>
      <p className="text-caption text-on-surface-variant">{details.join(' · ')}</p>
      <div className="mt-auto flex w-full flex-col items-center gap-md">
        {talent.rating ? (
          <p className="inline-flex items-center gap-sm text-label text-on-surface">
            <Stars value={talent.rating.average} />
            <span aria-hidden>
              {t('card.rating', {
                average: talent.rating.average.toFixed(1),
                count: talent.rating.count,
              })}
            </span>
            <span className="sr-only">
              {t('card.ratingLabel', {
                average: talent.rating.average.toFixed(1),
                count: talent.rating.count,
              })}
            </span>
          </p>
        ) : (
          <Badge tone="highlight">{t('card.newTalent')}</Badge>
        )}
        <ButtonLink
          href={`/talent/${talent.slug}`}
          variant="secondary"
          size="compact"
          fullWidth
          aria-label={t('card.viewProfileOf', { name: talent.fullName })}
        >
          {t('card.viewProfile')}
        </ButtonLink>
      </div>
    </article>
  );
}
