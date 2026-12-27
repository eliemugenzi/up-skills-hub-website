import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  detectImageType,
  ErrorCode,
  type MyProfile,
  PORTFOLIO_IMAGE_UPLOAD,
  PORTFOLIO_PROJECTS_MAX,
  type PortfolioProject as PortfolioProjectView,
  type MoveDirection,
  PROFILE_PHOTO_UPLOAD,
  profileProgress,
  type UpdateMyProfileInput,
  type UpdateMySkillsInput,
  updateMyProfileSchema,
  type portfolioProjectFormSchema,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { type UploadedImage } from '../content/content.service';
import { Skill } from '../skills/skill.entity';
import { sortSkills, toSkillView } from '../skills/skills.service';
import { StorageService } from '../storage/storage.service';
import { Enrolment } from './enrolment.entity';
import { PortfolioProject } from './portfolio-project.entity';
import { TraineeProfile } from './trainee-profile.entity';
import { TraineeSkill } from './trainee-skill.entity';

type ProjectForm = z.output<typeof portfolioProjectFormSchema>;

/** Names the API gives profile files: a UUID and an image extension. */
export const TALENT_FILE_NAME = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const;

/** Where the owner's own pages load a profile file from, public or not. */
export const ownFileUrl = (name: string) => `/api/trainee/profile/files/${name}`;

function invalid(field: string, message: string) {
  return new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path: [field], message },
  ]);
}

/** Checks an image by its bytes: PNG, JPG or WebP, within the size limit. */
function checkImage(file: UploadedImage | undefined, field: string, maxBytes: number) {
  if (!file || file.size === 0) throw invalid(field, 'Choose an image.');
  const type = detectImageType(new Uint8Array(file.buffer.subarray(0, 12)));
  if (!type) throw invalid(field, 'Upload a PNG, JPG or WebP image.');
  if (file.size > maxBytes) {
    throw invalid(field, `The image is larger than ${maxBytes / 1024 / 1024} MB.`);
  }
  return { buffer: file.buffer, contentType: type, extension: EXTENSIONS[type] };
}

/** "Aline Uwase" → "aline-uwase" (accents dropped, ASCII only). */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return slug || 'trainee';
}

/**
 * T6 My profile and T2 Skills & portfolio (FR-TRN-01–03, FR-PRF-01): a
 * trainee or intern edits only their own profile. The name and member ID are
 * managed by Up Skills Hub. The profile is public only once it has a photo,
 * a bio and a skill and the switch is on (FR-TAL-03); its address (a name
 * slug, SRD Q8) is fixed the first time it goes public, so shared links last.
 */
@Injectable()
export class TraineeProfileService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async mine(userId: string): Promise<MyProfile> {
    return this.view(
      this.dataSource.manager,
      await this.profileOf(this.dataSource.manager, userId),
    );
  }

  async update(userId: string, input: UpdateMyProfileInput): Promise<MyProfile> {
    const fields = updateMyProfileSchema.parse(input);
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      Object.assign(profile, fields);
      await manager.getRepository(TraineeProfile).save(profile);
      await this.ensureSlug(manager, profile);
      return this.view(manager, profile);
    });
  }

  async setPhoto(userId: string, file: UploadedImage | undefined): Promise<MyProfile> {
    const image = checkImage(file, 'photo', PROFILE_PHOTO_UPLOAD.maxBytes);
    const name = await this.store(image);
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      profile.photoUrl = name;
      await manager.getRepository(TraineeProfile).save(profile);
      await this.ensureSlug(manager, profile);
      return this.view(manager, profile);
    });
  }

  async removePhoto(userId: string): Promise<MyProfile> {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      profile.photoUrl = null;
      await manager.getRepository(TraineeProfile).save(profile);
      return this.view(manager, profile);
    });
  }

  /**
   * Replaces the skills list. New skills must be visible in the list; a
   * hidden skill the trainee already had may stay.
   */
  async setSkills(userId: string, input: UpdateMySkillsInput): Promise<MyProfile> {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      const repo = manager.getRepository(TraineeSkill);
      const current = new Set(
        (await repo.findBy({ traineeProfileId: profile.id })).map((row) => row.skillId),
      );
      const ids = input.skills.map((item) => item.skillId);
      const skills = ids.length ? await manager.getRepository(Skill).findBy({ id: In(ids) }) : [];
      const usable = new Set(
        skills.filter((skill) => skill.visible || current.has(skill.id)).map((skill) => skill.id),
      );
      const unknown = ids.find((id) => !usable.has(id));
      if (unknown) throw invalid('skills', 'One of the skills is no longer in the list.');

      await repo.delete({ traineeProfileId: profile.id });
      await repo.save(
        input.skills.map((item, index) =>
          repo.create({
            traineeProfileId: profile.id,
            skillId: item.skillId,
            level: item.level,
            sortOrder: index,
          }),
        ),
      );
      await this.ensureSlug(manager, profile);
      return this.view(manager, profile);
    });
  }

  async createProject(
    userId: string,
    form: ProjectForm,
    files: UploadedImage[],
  ): Promise<MyProfile> {
    if (form.keepImages.length) throw invalid('keepImages', 'A new project has no images yet.');
    const images = this.checkImages(files, 0);
    const names = await Promise.all(images.map((image) => this.store(image)));
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      const repo = manager.getRepository(PortfolioProject);
      const count = await repo.countBy({ traineeProfileId: profile.id });
      if (count >= PORTFOLIO_PROJECTS_MAX) {
        throw invalid('title', `You can show at most ${PORTFOLIO_PROJECTS_MAX} projects.`);
      }
      const project = repo.create({
        traineeProfileId: profile.id,
        title: form.title,
        description: form.description,
        link: form.link,
        imageUrls: names,
        sortOrder: count,
        technologies: await this.technologies(manager, form.technologyIds),
      });
      await repo.save(project);
      return this.view(manager, profile);
    });
  }

  async updateProject(
    userId: string,
    projectId: string,
    form: ProjectForm,
    files: UploadedImage[],
  ): Promise<MyProfile> {
    const images = this.checkImages(files, form.keepImages.length);
    const names = await Promise.all(images.map((image) => this.store(image)));
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      const project = await this.projectOf(manager, profile, projectId);
      // The page sends back the addresses it showed; only this project's own files stay.
      const kept = form.keepImages
        .map((url) => url.split('/').pop() ?? '')
        .filter((name) => project.imageUrls.includes(name));
      Object.assign(project, {
        title: form.title,
        description: form.description,
        link: form.link,
        imageUrls: [...kept, ...names],
        technologies: await this.technologies(manager, form.technologyIds),
      });
      await manager.getRepository(PortfolioProject).save(project);
      return this.view(manager, profile);
    });
  }

  /** Removes the project. Its images stay in storage, like other content uploads. */
  async deleteProject(userId: string, projectId: string): Promise<MyProfile> {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      const project = await this.projectOf(manager, profile, projectId);
      const repo = manager.getRepository(PortfolioProject);
      await repo.delete(project.id);
      const rest = await repo.find({
        where: { traineeProfileId: profile.id },
        order: { sortOrder: 'ASC' },
      });
      await Promise.all(rest.map((row, index) => repo.update(row.id, { sortOrder: index })));
      return this.view(manager, profile);
    });
  }

  async moveProject(userId: string, projectId: string, direction: MoveDirection) {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId, true);
      const repo = manager.getRepository(PortfolioProject);
      const rows = await repo.find({
        where: { traineeProfileId: profile.id },
        order: { sortOrder: 'ASC' },
      });
      const from = rows.findIndex((row) => row.id === projectId);
      if (from < 0) throw this.projectNotFound();
      const to = direction === 'UP' ? from - 1 : from + 1;
      if (to >= 0 && to < rows.length) {
        rows.splice(to, 0, ...rows.splice(from, 1));
        await Promise.all(rows.map((row, index) => repo.update(row.id, { sortOrder: index })));
      }
      return this.view(manager, profile);
    });
  }

  /** One of the trainee's own files (photo or project image), public or not. */
  async ownFile(userId: string, name: string) {
    if (!TALENT_FILE_NAME.test(name)) return null;
    const profile = await this.profileOf(this.dataSource.manager, userId);
    const owned =
      profile.photoUrl === name ||
      (await this.dataSource
        .getRepository(PortfolioProject)
        .createQueryBuilder('project')
        .where('project.traineeProfileId = :id', { id: profile.id })
        .andWhere(':name = ANY(project.imageUrls)', { name })
        .getExists());
    return owned ? this.storage.get(`talent/${name}`) : null;
  }

  // Internals

  private checkImages(files: UploadedImage[], kept: number) {
    if (kept + files.length > PORTFOLIO_IMAGE_UPLOAD.maxCount) {
      throw invalid('images', `Add at most ${PORTFOLIO_IMAGE_UPLOAD.maxCount} images.`);
    }
    return files.map((file) => checkImage(file, 'images', PORTFOLIO_IMAGE_UPLOAD.maxBytes));
  }

  private async store(image: { buffer: Buffer; contentType: string; extension: string }) {
    const name = `${randomUUID()}.${image.extension}`;
    await this.storage.put(`talent/${name}`, image.buffer, image.contentType);
    return name;
  }

  private async technologies(manager: EntityManager, ids: string[]): Promise<Skill[]> {
    if (!ids.length) return [];
    const skills = await manager.getRepository(Skill).findBy({ id: In(ids) });
    if (skills.length !== new Set(ids).size) {
      throw invalid('technologyIds', 'One of the technologies is no longer in the list.');
    }
    return skills;
  }

  /**
   * Gives the profile its public address the first time it is complete and
   * switched on. "aline-uwase", then "aline-uwase-2"… if the name is taken.
   */
  private async ensureSlug(manager: EntityManager, profile: TraineeProfile) {
    if (profile.slug || !profile.showPublicly) return;
    const skillCount = await manager
      .getRepository(TraineeSkill)
      .countBy({ traineeProfileId: profile.id });
    const { canPublish } = profileProgress({ ...profile, skillCount, projectCount: 0 });
    if (!canPublish) return;
    const base = slugify(profile.fullName);
    const taken = new Set(
      (
        await manager
          .getRepository(TraineeProfile)
          .createQueryBuilder('profile')
          .select('profile.slug', 'slug')
          .where('profile.slug = :base OR profile.slug LIKE :pattern', {
            base,
            pattern: `${base}-%`,
          })
          .getRawMany<{ slug: string }>()
      ).map((row) => row.slug),
    );
    let slug = base;
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
    profile.slug = slug;
    await manager.getRepository(TraineeProfile).update(profile.id, { slug });
    await this.audit.record(
      {
        actorId: profile.userId,
        action: 'profile.publish',
        entity: 'trainee_profile',
        entityId: profile.id,
        metadata: { slug },
      },
      manager,
    );
  }

  private async profileOf(
    manager: EntityManager,
    userId: string,
    lock = false,
  ): Promise<TraineeProfile> {
    const profile = await manager.getRepository(TraineeProfile).findOne({
      where: { userId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!profile) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'No trainee profile.');
    }
    return profile;
  }

  private async projectOf(manager: EntityManager, profile: TraineeProfile, id: string) {
    const project = await manager
      .getRepository(PortfolioProject)
      .findOne({ where: { id, traineeProfileId: profile.id }, relations: { technologies: true } });
    if (!project) throw this.projectNotFound();
    return project;
  }

  private projectNotFound() {
    return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Project not found.');
  }

  private async view(manager: EntityManager, profile: TraineeProfile): Promise<MyProfile> {
    const [skills, projects, enrolment] = await Promise.all([
      manager.getRepository(TraineeSkill).find({
        where: { traineeProfileId: profile.id },
        relations: { skill: true },
        order: { sortOrder: 'ASC' },
      }),
      manager.getRepository(PortfolioProject).find({
        where: { traineeProfileId: profile.id },
        relations: { technologies: true },
        order: { sortOrder: 'ASC' },
      }),
      manager.getRepository(Enrolment).findOne({
        where: { traineeProfileId: profile.id },
        relations: { program: true, programOption: true },
        order: { createdAt: 'DESC' },
      }),
    ]);
    const progress = profileProgress({
      ...profile,
      skillCount: skills.length,
      projectCount: projects.length,
    });
    return {
      memberId: profile.memberId,
      kind: profile.kind,
      fullName: profile.fullName,
      photoUrl: profile.photoUrl ? ownFileUrl(profile.photoUrl) : null,
      headline: profile.headline,
      bio: profile.bio,
      district: profile.district,
      program: enrolment?.program
        ? {
            name: enrolment.programOption?.label ?? enrolment.program.name,
            status: enrolment.status,
            completedOn: enrolment.completedOn,
          }
        : null,
      showPublicly: profile.showPublicly,
      slug: profile.slug,
      skills: skills.map((row) => ({ ...toSkillView(row.skill!), level: row.level })),
      projects: projects.map((project): PortfolioProjectView => ({
        id: project.id,
        title: project.title,
        description: project.description,
        link: project.link,
        technologies: sortSkills(project.technologies ?? []).map(toSkillView),
        images: project.imageUrls.map(ownFileUrl),
      })),
      ...progress,
      isPublic: progress.canPublish && profile.showPublicly,
    };
  }
}
