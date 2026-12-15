import { type TeamMember } from '@up-skills-hub/shared';
import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { SocialIcon } from '@/components/brand/social-icon';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-ABT-01 Our Team: photo, name, role and an optional LinkedIn link per person. */
export async function TeamGrid({ team }: { team: TeamMember[] }) {
  const t = await getTranslations('About.team');
  return (
    <Section aria-labelledby="team-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="team-title" overline={t('overline')} title={t('title')} />
      {team.length ? (
        <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-4">
          {team.map((member) => (
            <Card
              as="li"
              key={member.id}
              interactive
              className="flex flex-col items-center gap-md text-center"
            >
              <Avatar
                name={member.name}
                src={member.photoUrl}
                size="xl"
                className="border border-outline"
              />
              <div className="flex flex-col gap-xs">
                <h3 className="text-h4 text-on-surface">{member.name}</h3>
                <p className="text-body-sm text-on-surface-variant">{member.role}</p>
              </div>
              {member.linkedinUrl ? (
                <a
                  href={member.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('linkedin', { name: member.name })}
                  className="mt-auto inline-flex size-11 items-center justify-center rounded-md bg-primary-container text-primary transition-colors duration-120 ease-out hover:bg-primary hover:text-on-primary focus-ring"
                >
                  <SocialIcon network="linkedin" className="size-5" />
                </a>
              ) : null}
            </Card>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      )}
    </Section>
  );
}
