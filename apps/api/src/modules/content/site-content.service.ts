import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminSiteContent,
  type AdminTeamMember,
  ErrorCode,
  type MoveDirection,
  type PublicSiteContent,
  type Published,
  SITE_SECTIONS,
  SiteSection,
  type SiteImageSection,
  type TeamMember as TeamMemberView,
  type teamMemberInputSchema,
  type updateSiteSectionSchema,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import {
  checkContentImage,
  notFound,
  storeContentImage,
  swapPosition,
  type UploadedImage,
} from './content.service';
import { INTERNSHIP_KEY, SiteSectionRow } from './site-section.entity';
import { TeamMember } from './team-member.entity';

type Content = Omit<PublicSiteContent, 'team' | 'internship'>;
type SectionUpdate = z.output<typeof updateSiteSectionSchema>;
type TeamInput = z.output<typeof teamMemberInputSchema>;

/**
 * AD9 Site content (FR-ADM-08, FR-ABT-01). Each section is one row whose
 * JSON the public site reads; publishing replaces it at once (no drafts) and
 * is audited. Images are uploaded separately and keep their place when the
 * text is published. Team members work like partners (AD13).
 */
@Injectable()
export class SiteContentService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  // Public

  async publicContent(): Promise<PublicSiteContent> {
    const [rows, team, internship] = await Promise.all([
      this.sections(),
      this.dataSource
        .getRepository(TeamMember)
        .find({ where: { visible: true }, order: { sortOrder: 'ASC' } }),
      this.dataSource.getRepository(SiteSectionRow).findOneBy({ key: INTERNSHIP_KEY }),
    ]);
    if (!internship) {
      // Only possible if the ProgramAdmin migration did not run.
      throw new ApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR,
        'Site content is missing: INTERNSHIP.',
      );
    }
    return {
      ...compose(rows),
      internship: internship.value as PublicSiteContent['internship'],
      team: team.map(toTeamView),
    };
  }

  // Admin

  async adminContent(): Promise<AdminSiteContent> {
    const [rows, team] = await Promise.all([
      this.sections(true),
      this.dataSource
        .getRepository(TeamMember)
        .find({ order: { sortOrder: 'ASC' }, relations: { updatedBy: true } }),
    ]);
    const published = Object.fromEntries(
      SITE_SECTIONS.map((key) => [key, publishedBy(rows.get(key))]),
    ) as AdminSiteContent['published'];
    const latest = team.reduce<TeamMember | undefined>(
      (last, row) => (!last || row.updatedAt > last.updatedAt ? row : last),
      undefined,
    );
    return {
      content: compose(rows),
      published,
      team: team.map(toAdminTeamMember),
      teamPublished: latest ? publishedBy(latest) : { at: null, by: null },
    };
  }

  async updateSection(input: SectionUpdate, actorId: string): Promise<AdminSiteContent> {
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lockSection(manager, input.section);
      await manager
        .getRepository(SiteSectionRow)
        .save(Object.assign(row, { value: toStored(input, row.value), updatedById: actorId }));
      await this.audit.record(
        {
          actorId,
          action: 'site.update',
          entity: 'site_section',
          entityId: row.id,
          metadata: { section: input.section },
        },
        manager,
      );
    });
    return this.adminContent();
  }

  async setSectionImage(
    section: SiteImageSection,
    file: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminSiteContent> {
    const image = checkContentImage(file, 'image');
    const imageUrl = await storeContentImage(this.storage, 'site', image);
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lockSection(manager, section);
      await manager
        .getRepository(SiteSectionRow)
        .save(Object.assign(row, { value: { ...row.value, imageUrl }, updatedById: actorId }));
      await this.audit.record(
        {
          actorId,
          action: 'site.image',
          entity: 'site_section',
          entityId: row.id,
          metadata: { section },
        },
        manager,
      );
    });
    return this.adminContent();
  }

  /** New people go to the end. Without a photo the About page shows initials. */
  async createTeamMember(
    input: TeamInput,
    photo: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminTeamMember> {
    const image = photo && photo.size > 0 ? checkContentImage(photo, 'photo') : null;
    const photoUrl = image ? await storeContentImage(this.storage, 'team', image) : null;
    const member = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(TeamMember);
      await manager.query('LOCK TABLE "team_members" IN SHARE ROW EXCLUSIVE MODE');
      const last = await repo.findOne({ where: {}, order: { sortOrder: 'DESC' } });
      const saved = await repo.save(
        repo.create({
          ...fields(input),
          photoUrl,
          sortOrder: (last?.sortOrder ?? 0) + 1,
          updatedById: actorId,
        }),
      );
      await this.audit.record(
        {
          actorId,
          action: 'team.create',
          entity: 'team_member',
          entityId: saved.id,
          metadata: { name: saved.name },
        },
        manager,
      );
      return saved;
    });
    return toAdminTeamMember(member);
  }

  /** The photo is replaced only when a new one is sent. */
  async updateTeamMember(
    id: string,
    input: TeamInput,
    photo: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminTeamMember> {
    const image = photo && photo.size > 0 ? checkContentImage(photo, 'photo') : null;
    if (!(await this.dataSource.getRepository(TeamMember).existsBy({ id }))) {
      throw notFound('This team member was not found.');
    }
    const photoUrl = image ? await storeContentImage(this.storage, 'team', image) : undefined;
    await this.dataSource.transaction(async (manager) => {
      await this.lockMember(manager, id);
      await manager.getRepository(TeamMember).update(id, {
        ...fields(input),
        ...(photoUrl ? { photoUrl } : {}),
        updatedById: actorId,
      });
      await this.audit.record(
        {
          actorId,
          action: 'team.update',
          entity: 'team_member',
          entityId: id,
          metadata: { name: input.name, photo: Boolean(photoUrl) },
        },
        manager,
      );
    });
    return this.adminMember(id);
  }

  async setTeamMemberVisibility(
    id: string,
    visible: boolean,
    actorId: string,
  ): Promise<AdminTeamMember> {
    await this.dataSource.transaction(async (manager) => {
      const member = await this.lockMember(manager, id);
      if (member.visible === visible) return;
      await manager.getRepository(TeamMember).update(id, { visible, updatedById: actorId });
      await this.audit.record(
        {
          actorId,
          action: visible ? 'team.show' : 'team.hide',
          entity: 'team_member',
          entityId: id,
          metadata: { name: member.name },
        },
        manager,
      );
    });
    return this.adminMember(id);
  }

  async moveTeamMember(
    id: string,
    direction: MoveDirection,
    actorId: string,
  ): Promise<AdminTeamMember[]> {
    await this.dataSource.transaction(async (manager) => {
      const member = await this.lockMember(manager, id);
      await swapPosition(manager, TeamMember, member, direction);
      await manager.getRepository(TeamMember).update(id, { updatedById: actorId });
      await this.audit.record(
        {
          actorId,
          action: 'team.move',
          entity: 'team_member',
          entityId: id,
          metadata: { name: member.name, direction },
        },
        manager,
      );
    });
    return (await this.adminContent()).team;
  }

  /** Removes the person from About Us. An uploaded photo stays in storage. */
  async deleteTeamMember(id: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const member = await this.lockMember(manager, id);
      await manager.getRepository(TeamMember).delete(id);
      await this.audit.record(
        {
          actorId,
          action: 'team.delete',
          entity: 'team_member',
          entityId: id,
          metadata: { name: member.name },
        },
        manager,
      );
    });
  }

  // Helpers

  private async sections(withAuthor = false): Promise<Map<SiteSection, SiteSectionRow>> {
    const rows = await this.dataSource
      .getRepository(SiteSectionRow)
      .find({ relations: withAuthor ? { updatedBy: true } : {} });
    // Only AD9's sections; the CEO message row (AD12) is read by StoriesService.
    const byKey = new Map(
      rows.flatMap((row) =>
        (SITE_SECTIONS as readonly string[]).includes(row.key)
          ? [[row.key as SiteSection, row] as const]
          : [],
      ),
    );
    const missing = SITE_SECTIONS.filter((key) => !byKey.has(key));
    if (missing.length > 0) {
      // Only possible if the SiteContent migration did not run.
      throw new ApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR,
        `Site content is missing: ${missing.join(', ')}.`,
      );
    }
    return byKey;
  }

  private async lockSection(manager: EntityManager, key: SiteSection): Promise<SiteSectionRow> {
    const row = await manager
      .getRepository(SiteSectionRow)
      .findOne({ where: { key }, lock: { mode: 'pessimistic_write' } });
    if (!row) throw notFound('This section was not found.');
    return row;
  }

  private async lockMember(manager: EntityManager, id: string): Promise<TeamMember> {
    const member = await manager
      .getRepository(TeamMember)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!member) throw notFound('This team member was not found.');
    return member;
  }

  private async adminMember(id: string): Promise<AdminTeamMember> {
    const member = await this.dataSource.getRepository(TeamMember).findOneByOrFail({ id });
    return toAdminTeamMember(member);
  }
}

/** The public shape from the stored sections. */
function compose(rows: Map<SiteSection, SiteSectionRow>): Content {
  const value = <T>(key: SiteSection) => rows.get(key)!.value as T;
  return {
    hero: value<Content['hero']>(SiteSection.HERO),
    intro: value<Content['intro']>(SiteSection.INTRO),
    achievements: value<{ achievements: Content['achievements'] }>(SiteSection.STATS).achievements,
    about: {
      ...value<Omit<Content['about'], 'approach'>>(SiteSection.ABOUT),
      approach: value<{ approach: Content['about']['approach'] }>(SiteSection.APPROACH).approach,
    },
    contact: value<Content['contact']>(SiteSection.CONTACT),
    social: value<{ social: Content['social'] }>(SiteSection.SOCIAL).social,
  };
}

/** What a section stores after publishing; uploaded images keep their place. */
function toStored(input: SectionUpdate, current: Record<string, unknown>): Record<string, unknown> {
  switch (input.section) {
    case SiteSection.HERO:
    case SiteSection.ABOUT:
      return { ...input.value, imageUrl: current.imageUrl ?? null };
    case SiteSection.STATS:
      return {
        achievements: input.value.achievements.map(({ description, ...stat }) => ({
          ...stat,
          ...(description ? { description } : {}),
        })),
      };
    case SiteSection.CONTACT:
      return { ...input.value, whatsapp: input.value.whatsapp || null };
    case SiteSection.SOCIAL:
      return {
        social: Object.entries(input.value.links)
          .filter(([, url]) => url)
          .map(([network, url]) => ({ network, url })),
      };
    default:
      return input.value;
  }
}

function publishedBy(
  row:
    | {
        updatedAt: Date;
        updatedBy: { name: string | null; email: string | null } | null;
        updatedById: string | null;
      }
    | undefined,
): Published {
  // The starting content was never published by anyone.
  if (!row?.updatedById) return { at: null, by: null };
  return {
    at: row.updatedAt.toISOString(),
    by: row.updatedBy?.name ?? row.updatedBy?.email ?? null,
  };
}

function fields(input: TeamInput) {
  return {
    name: input.name,
    role: input.role,
    linkedinUrl: input.linkedinUrl || null,
    email: input.email ? input.email.trim().toLowerCase() : null,
    visible: input.visible,
  };
}

function toTeamView(row: TeamMember): TeamMemberView {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    linkedinUrl: row.linkedinUrl,
    photoUrl: row.photoUrl,
  };
}

function toAdminTeamMember(row: TeamMember): AdminTeamMember {
  return { ...toTeamView(row), email: row.email, visible: row.visible, sortOrder: row.sortOrder };
}
