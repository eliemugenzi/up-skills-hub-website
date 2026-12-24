import { type AdminTeamMember, type Published } from '@up-skills-hub/shared';
import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { RowControls } from '@/components/admin/content/row-controls';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { DeleteTeamMember } from './delete-team-member';
import { PublishBar } from './section-editor';
import { TeamDrawer } from './team-drawer';

/**
 * AD9 Team members (FR-ABT-01): the people on About Us in their order. Each
 * change is saved and published at once, so the bar only says who last
 * changed the team.
 */
export async function TeamAdmin({
  team,
  published,
}: {
  team: AdminTeamMember[];
  published: Published;
}) {
  const t = await getTranslations('AdminSite');
  const shown = team.filter((member) => member.visible).length;
  return (
    <section aria-labelledby="section-title" className="flex flex-col">
      <div className="flex flex-col gap-lg p-lg sm:p-xl">
        <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-xs">
            <h2 id="section-title" className="text-h3 text-on-surface">
              {t('sections.team')}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              {t('team.shownCount', { count: shown })}
            </p>
          </div>
          <TeamDrawer />
        </div>
        {team.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" strokeWidth={1.75} aria-hidden />}
            title={t('team.emptyTitle')}
            description={t('team.emptyText')}
          />
        ) : (
          <ol aria-label={t('team.listLabel')} className="flex flex-col gap-md">
            {team.map((member, index) => (
              <li
                key={member.id}
                className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg"
              >
                <div className="flex min-w-0 flex-1 items-center gap-md">
                  <span aria-hidden>
                    <Avatar name={member.name} src={member.photoUrl} size="lg" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-2xs">
                    <h3 className="text-h4 text-on-surface">{member.name}</h3>
                    <p className="text-body-sm text-on-surface-variant">{member.role}</p>
                    {member.linkedinUrl ? (
                      <p className="truncate text-caption text-primary">
                        {member.linkedinUrl.replace(/^https:\/\/(www\.)?linkedin\.com\//, '')}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-sm">
                  <RowControls
                    target={{
                      kind: 'team',
                      key: member.id,
                      name: member.name,
                      visible: member.visible,
                    }}
                    position={index + 1}
                    count={team.length}
                  />
                  <TeamDrawer member={member} />
                  <DeleteTeamMember id={member.id} name={member.name} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      {published.at ? <PublishBar published={published} /> : null}
    </section>
  );
}
