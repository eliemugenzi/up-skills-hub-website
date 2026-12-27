import { MemberKind, type Skill } from '@up-skills-hub/shared';
import { GraduationCap, MapPin, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

/** How many skills a talent card shows before "+N more". */
const SHOWN_SKILLS = 3;

export interface TalentCardData {
  fullName: string;
  kind: MemberKind;
  photoUrl: string | null;
  headline: string | null;
  location: string | null;
  skills: Pick<Skill, 'id' | 'name'>[];
  program: string | null;
}

/**
 * A trainee as employers see them (FR-TAL-01): photo, name, headline,
 * location, rating, top skills and program. Never phone or email
 * (FR-PRF-02). Used as T6's preview; Browse Talent (M1) reuses it.
 */
export function TalentCard({
  talent,
  privatePhoto = false,
}: {
  talent: TalentCardData;
  /** The owner's own photo, served with their cookies. */
  privatePhoto?: boolean;
}) {
  const t = useTranslations('TraineeProfile.preview');
  const extra = talent.skills.length - SHOWN_SKILLS;
  return (
    <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface-alt p-lg">
      <div className="flex items-center gap-md">
        <Avatar name={talent.fullName} src={talent.photoUrl} size="lg" unoptimized={privatePhoto} />
        <div className="flex min-w-0 flex-col gap-xs">
          <p className="flex flex-wrap items-center gap-sm text-h4 text-on-surface">
            <span className="truncate">{talent.fullName}</span>
            {talent.kind === MemberKind.INTERN ? <Badge tone="growth">{t('intern')}</Badge> : null}
          </p>
          <p className="truncate text-body-sm text-on-surface-variant">
            {talent.headline ?? <span className="italic">{t('noHeadline')}</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-lg gap-y-xs text-caption text-on-surface-variant">
        {talent.location ? (
          <span className="inline-flex items-center gap-xs">
            <MapPin className="size-4" strokeWidth={1.75} aria-hidden />
            {talent.location}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-xs">
          <Star className="size-4" strokeWidth={1.75} aria-hidden />
          {t('noRatings')}
        </span>
      </div>
      {talent.skills.length ? (
        <ul className="flex flex-wrap gap-xs">
          {talent.skills.slice(0, SHOWN_SKILLS).map((skill) => (
            <li key={skill.id}>
              <Badge tone="skill">{skill.name}</Badge>
            </li>
          ))}
          {extra > 0 ? (
            <li>
              <Badge>{t('moreSkills', { count: extra })}</Badge>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-caption italic text-on-surface-variant">{t('noSkills')}</p>
      )}
      {talent.program ? (
        <p className="flex items-center gap-xs border-t border-outline pt-md text-caption text-success">
          <GraduationCap className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {talent.program}
        </p>
      ) : null}
    </div>
  );
}
