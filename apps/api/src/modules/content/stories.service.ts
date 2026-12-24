import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminLeadership,
  type AdminProject,
  type AdminStories,
  type AdminStory,
  CONSENT_NEEDED_MESSAGE,
  ErrorCode,
  type leadershipInputSchema,
  type MoveDirection,
  type projectInputSchema,
  type PublicStories,
  type storyInputSchema,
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
import { LEADERSHIP_KEY, SiteSectionRow } from './site-section.entity';
import { Story } from './story.entity';
import { SuccessProjectRow } from './success-project.entity';

type StoryInput = z.output<typeof storyInputSchema>;
type ProjectInput = z.output<typeof projectInputSchema>;
type LeadershipInput = z.output<typeof leadershipInputSchema>;

/** Optional uploads with a story: the person's photo and the testimonial graphic. */
export interface StoryFiles {
  photo?: UploadedImage;
  image?: UploadedImage;
}

const EMPTY_LEADERSHIP: AdminLeadership = {
  name: '',
  role: '',
  quote: '',
  photoUrl: null,
  visible: false,
};

/**
 * AD12 Success stories (FR-ADM-08, FR-STR-01–03). A story is public only
 * when it is visible and the person's consent is recorded (the database
 * refuses anything else too). Testimonials and internship stories share a
 * table and are ordered within their own list. Every change is audited.
 */
@Injectable()
export class StoriesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  // Public

  async publicStories(): Promise<PublicStories> {
    const [stories, projects, leadership] = await Promise.all([
      this.dataSource
        .getRepository(Story)
        .createQueryBuilder('story')
        .where('story.visible = true AND story.consentAt IS NOT NULL')
        .orderBy('story.sortOrder', 'ASC')
        .getMany(),
      this.dataSource
        .getRepository(SuccessProjectRow)
        .find({ where: { visible: true }, order: { sortOrder: 'ASC' } }),
      this.leadershipRow(),
    ]);
    const message = leadershipValue(leadership);
    return {
      testimonials: stories.map(toPublicStory),
      projects: projects.map(toPublicProject),
      leadership:
        message.visible && message.quote
          ? {
              id: 'ceo',
              name: message.name,
              role: message.role,
              quote: message.quote,
              photoUrl: message.photoUrl,
            }
          : null,
    };
  }

  // Admin

  async adminStories(): Promise<AdminStories> {
    const [stories, projects, leadership] = await Promise.all([
      this.dataSource
        .getRepository(Story)
        .find({ order: { sortOrder: 'ASC' }, relations: { consentBy: true } }),
      this.dataSource.getRepository(SuccessProjectRow).find({ order: { sortOrder: 'ASC' } }),
      this.leadershipRow(true),
    ]);
    return {
      testimonials: stories.map(toAdminStory),
      projects: projects.map(toAdminProject),
      leadership: leadershipValue(leadership),
      leadershipPublished: leadership.updatedById
        ? {
            at: leadership.updatedAt.toISOString(),
            by: leadership.updatedBy?.name ?? leadership.updatedBy?.email ?? null,
          }
        : { at: null, by: null },
    };
  }

  /** New stories go to the end of their list. */
  async createStory(input: StoryInput, files: StoryFiles, actorId: string): Promise<AdminStory> {
    const urls = await this.storeStoryFiles(files);
    const story = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Story);
      await manager.query('LOCK TABLE "stories" IN SHARE ROW EXCLUSIVE MODE');
      const last = await repo.findOne({
        where: { type: input.type },
        order: { sortOrder: 'DESC' },
      });
      const saved = await repo.save(
        repo.create({
          ...storyFields(input),
          ...consentFields(input.consent, null, actorId),
          photoUrl: urls.photoUrl ?? null,
          imageUrl: urls.imageUrl ?? null,
          sortOrder: (last?.sortOrder ?? 0) + 1,
        }),
      );
      await this.record(manager, actorId, 'story.create', saved, { consent: input.consent });
      return saved;
    });
    return this.adminStory(story.id);
  }

  /** Images are replaced only when new ones are sent. */
  async updateStory(
    id: string,
    input: StoryInput,
    files: StoryFiles,
    actorId: string,
  ): Promise<AdminStory> {
    if (!(await this.dataSource.getRepository(Story).existsBy({ id }))) {
      throw notFound('This story was not found.');
    }
    const urls = await this.storeStoryFiles(files);
    await this.dataSource.transaction(async (manager) => {
      const story = await this.lockStory(manager, id);
      const moved = story.type !== input.type;
      let sortOrder = story.sortOrder;
      if (moved) {
        // Changing tabs puts the story at the end of its new list.
        const last = await manager
          .getRepository(Story)
          .findOne({ where: { type: input.type }, order: { sortOrder: 'DESC' } });
        sortOrder = (last?.sortOrder ?? 0) + 1;
      }
      await manager.getRepository(Story).update(id, {
        ...storyFields(input),
        ...consentFields(input.consent, story, actorId),
        ...urls,
        sortOrder,
      });
      await this.record(manager, actorId, 'story.update', story, {
        consent: input.consent,
        photo: Boolean(urls.photoUrl),
        image: Boolean(urls.imageUrl),
      });
    });
    return this.adminStory(id);
  }

  /** Showing needs recorded consent. */
  async setStoryVisibility(id: string, visible: boolean, actorId: string): Promise<AdminStory> {
    await this.dataSource.transaction(async (manager) => {
      const story = await this.lockStory(manager, id);
      if (story.visible === visible) return;
      if (visible && !story.consentAt) {
        throw new ApiException(
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_FAILED,
          CONSENT_NEEDED_MESSAGE,
          [{ path: ['consent'], message: CONSENT_NEEDED_MESSAGE }],
        );
      }
      await manager.getRepository(Story).update(id, { visible });
      await this.record(manager, actorId, visible ? 'story.show' : 'story.hide', story);
    });
    return this.adminStory(id);
  }

  async moveStory(id: string, direction: MoveDirection, actorId: string): Promise<AdminStory[]> {
    await this.dataSource.transaction(async (manager) => {
      const story = await this.lockStory(manager, id);
      await swapPosition(manager, Story, story, direction, { type: story.type });
      await this.record(manager, actorId, 'story.move', story, { direction });
    });
    return (await this.adminStories()).testimonials;
  }

  /** Removes the story. Its uploaded images stay in storage. */
  async deleteStory(id: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const story = await this.lockStory(manager, id);
      await manager.getRepository(Story).delete(id);
      await this.record(manager, actorId, 'story.delete', story);
    });
  }

  async createProject(
    input: ProjectInput,
    image: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminProject> {
    const imageUrl = await this.storeOptional(image, 'image');
    const project = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SuccessProjectRow);
      await manager.query('LOCK TABLE "success_projects" IN SHARE ROW EXCLUSIVE MODE');
      const last = await repo.findOne({ where: {}, order: { sortOrder: 'DESC' } });
      const saved = await repo.save(
        repo.create({
          ...projectFields(input),
          imageUrl: imageUrl ?? null,
          sortOrder: (last?.sortOrder ?? 0) + 1,
        }),
      );
      await this.recordProject(manager, actorId, 'project.create', saved);
      return saved;
    });
    return toAdminProject(project);
  }

  async updateProject(
    id: string,
    input: ProjectInput,
    image: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminProject> {
    if (!(await this.dataSource.getRepository(SuccessProjectRow).existsBy({ id }))) {
      throw notFound('This project was not found.');
    }
    const imageUrl = await this.storeOptional(image, 'image');
    await this.dataSource.transaction(async (manager) => {
      const project = await this.lockProject(manager, id);
      await manager.getRepository(SuccessProjectRow).update(id, {
        ...projectFields(input),
        ...(imageUrl ? { imageUrl } : {}),
      });
      await this.recordProject(manager, actorId, 'project.update', project);
    });
    return this.adminProject(id);
  }

  async setProjectVisibility(id: string, visible: boolean, actorId: string): Promise<AdminProject> {
    await this.dataSource.transaction(async (manager) => {
      const project = await this.lockProject(manager, id);
      if (project.visible === visible) return;
      await manager.getRepository(SuccessProjectRow).update(id, { visible });
      await this.recordProject(
        manager,
        actorId,
        visible ? 'project.show' : 'project.hide',
        project,
      );
    });
    return this.adminProject(id);
  }

  async moveProject(
    id: string,
    direction: MoveDirection,
    actorId: string,
  ): Promise<AdminProject[]> {
    await this.dataSource.transaction(async (manager) => {
      const project = await this.lockProject(manager, id);
      await swapPosition(manager, SuccessProjectRow, project, direction);
      await this.recordProject(manager, actorId, 'project.move', project, { direction });
    });
    return (await this.adminStories()).projects;
  }

  async deleteProject(id: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const project = await this.lockProject(manager, id);
      await manager.getRepository(SuccessProjectRow).delete(id);
      await this.recordProject(manager, actorId, 'project.delete', project);
    });
  }

  /** The CEO's message; the photo is replaced only when a new one is sent. */
  async updateLeadership(
    input: LeadershipInput,
    photo: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminStories> {
    const photoUrl = await this.storeOptional(photo, 'photo');
    await this.dataSource.transaction(async (manager) => {
      const row = await manager
        .getRepository(SiteSectionRow)
        .findOne({ where: { key: LEADERSHIP_KEY }, lock: { mode: 'pessimistic_write' } });
      if (!row) throw notFound('The CEO message was not found.');
      const current = leadershipValue(row);
      await manager.getRepository(SiteSectionRow).save(
        Object.assign(row, {
          value: { ...input, photoUrl: photoUrl ?? current.photoUrl },
          updatedById: actorId,
        }),
      );
      await this.audit.record(
        {
          actorId,
          action: 'leadership.update',
          entity: 'site_section',
          entityId: row.id,
          metadata: { visible: input.visible, photo: Boolean(photoUrl) },
        },
        manager,
      );
    });
    return this.adminStories();
  }

  // Helpers

  private async leadershipRow(withAuthor = false): Promise<SiteSectionRow> {
    const row = await this.dataSource.getRepository(SiteSectionRow).findOne({
      where: { key: LEADERSHIP_KEY },
      relations: withAuthor ? { updatedBy: true } : {},
    });
    if (!row) {
      // Only possible if the SuccessStories migration did not run.
      throw new ApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR,
        'The CEO message is missing.',
      );
    }
    return row;
  }

  private async storeStoryFiles(files: StoryFiles) {
    const [photoUrl, imageUrl] = await Promise.all([
      this.storeOptional(files.photo, 'photo'),
      this.storeOptional(files.image, 'image'),
    ]);
    return { ...(photoUrl ? { photoUrl } : {}), ...(imageUrl ? { imageUrl } : {}) };
  }

  private async storeOptional(
    file: UploadedImage | undefined,
    field: string,
  ): Promise<string | undefined> {
    if (!file || file.size === 0) return undefined;
    return storeContentImage(this.storage, 'stories', checkContentImage(file, field));
  }

  private async lockStory(manager: EntityManager, id: string): Promise<Story> {
    const story = await manager
      .getRepository(Story)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!story) throw notFound('This story was not found.');
    return story;
  }

  private async lockProject(manager: EntityManager, id: string): Promise<SuccessProjectRow> {
    const project = await manager
      .getRepository(SuccessProjectRow)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!project) throw notFound('This project was not found.');
    return project;
  }

  private async adminStory(id: string): Promise<AdminStory> {
    const story = await this.dataSource
      .getRepository(Story)
      .findOneOrFail({ where: { id }, relations: { consentBy: true } });
    return toAdminStory(story);
  }

  private async adminProject(id: string): Promise<AdminProject> {
    return toAdminProject(
      await this.dataSource.getRepository(SuccessProjectRow).findOneByOrFail({ id }),
    );
  }

  private record(
    manager: EntityManager,
    actorId: string,
    action: string,
    story: Story,
    extra: Record<string, unknown> = {},
  ) {
    return this.audit.record(
      {
        actorId,
        action,
        entity: 'story',
        entityId: story.id,
        metadata: { type: story.type, name: story.name, ...extra },
      },
      manager,
    );
  }

  private recordProject(
    manager: EntityManager,
    actorId: string,
    action: string,
    project: SuccessProjectRow,
    extra: Record<string, unknown> = {},
  ) {
    return this.audit.record(
      {
        actorId,
        action,
        entity: 'success_project',
        entityId: project.id,
        metadata: { title: project.title, ...extra },
      },
      manager,
    );
  }
}

function storyFields(input: StoryInput) {
  return {
    type: input.type,
    name: input.name,
    program: input.program,
    currentRole: input.currentRole || null,
    cohort: input.cohort || null,
    tag: input.tag || null,
    quote: input.quote,
    featured: input.featured,
    visible: input.visible,
  };
}

/** Consent is stamped once, when first given; withdrawing it clears the stamp. */
function consentFields(consent: boolean, current: Story | null, actorId: string) {
  if (!consent) return { consentAt: null, consentById: null };
  if (current?.consentAt) return {};
  return { consentAt: new Date(), consentById: actorId };
}

function projectFields(input: ProjectInput) {
  return {
    title: input.title,
    description: input.description,
    technologies: input.technologies,
    trainees: input.trainees,
    liveUrl: input.liveUrl || null,
    visible: input.visible,
  };
}

function leadershipValue(row: SiteSectionRow): AdminLeadership {
  return { ...EMPTY_LEADERSHIP, ...(row.value as Partial<AdminLeadership>) };
}

function toPublicStory(row: Story) {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    course: row.program,
    currentRole: row.currentRole,
    quote: row.quote,
    photoUrl: row.photoUrl,
    cohort: row.cohort,
    tag: row.tag,
    imageUrl: row.imageUrl,
    featured: row.featured,
  };
}

function toAdminStory(row: Story): AdminStory {
  return {
    ...toPublicStory(row),
    visible: row.visible,
    sortOrder: row.sortOrder,
    consentAt: row.consentAt?.toISOString() ?? null,
    consentBy: row.consentBy?.name ?? row.consentBy?.email ?? null,
  };
}

function toPublicProject(row: SuccessProjectRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    imageUrl: row.imageUrl,
    technologies: row.technologies,
    trainees: row.trainees.map((name) => ({ name, profileSlug: null })),
    liveUrl: row.liveUrl,
  };
}

function toAdminProject(row: SuccessProjectRow): AdminProject {
  return { ...toPublicProject(row), visible: row.visible, sortOrder: row.sortOrder };
}
