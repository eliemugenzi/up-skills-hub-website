import { type TeamMember } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { SocialIcon } from '@/components/brand/social-icon';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * FR-ABT-01 Meet our team: the people an admin adds in AD9, in their order.
 * Without anyone added the section is left out.
 */
export async function TeamSection({ team }: { team: TeamMember[] }) {
  if (!team.length) return null;
  const t = await getTranslations('About.team');
  return (
    <Section aria-labelledby="team-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="team-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-lg sm:grid-cols-2 lg:grid-cols-4">
        {team.map((member) => (
          <Card as="li" key={member.id} className="flex flex-col items-center gap-md text-center">
            <span aria-hidden>
              <Avatar name={member.name} src={member.photoUrl} size="xl" />
            </span>
            <div className="flex flex-col gap-2xs">
              <h3 className="text-h4 text-on-surface">{member.name}</h3>
              <p className="text-body-sm text-on-surface-variant">{member.role}</p>
            </div>
            {member.linkedinUrl ? (
              <a
                href={member.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex min-h-11 items-center gap-xs rounded-sm px-sm text-label text-primary hover:underline"
              >
                <SocialIcon network="LINKEDIN" className="size-5" />
                {t.rich('linkedin', {
                  name: member.name,
                  sr: (chunks) => <span className="sr-only">{chunks}</span>,
                })}
              </a>
            ) : null}
          </Card>
        ))}
      </ul>
    </Section>
  );
}
