import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminSkill,
  type CreateSkillInput,
  ErrorCode,
  type Skill as SkillView,
  SKILL_CATEGORIES,
  type UpdateSkillInput,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { Skill } from './skill.entity';

/** Category order of the Programs page, then name. */
export function sortSkills<T extends { category: string; name: string }>(skills: T[]): T[] {
  const rank = (category: string) => SKILL_CATEGORIES.indexOf(category as never);
  return [...skills].sort(
    (a, b) =>
      rank(a.category) - rank(b.category) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  );
}

export const toSkillView = (skill: Skill): SkillView => ({
  id: skill.id,
  name: skill.name,
  category: skill.category,
});

/**
 * AD9 Skills list (FR-ADM-08): what trainees pick for their profiles and,
 * later, employers for tasks. Admins add, rename, move, hide and merge
 * skills; every change is audited. Skills are never deleted outright, only
 * merged into another, so no profile loses a skill silently.
 */
@Injectable()
export class SkillsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /** The skills trainees can pick. */
  async visibleSkills(): Promise<SkillView[]> {
    const rows = await this.dataSource.getRepository(Skill).find({ where: { visible: true } });
    return sortSkills(rows).map(toSkillView);
  }

  async adminSkills(): Promise<AdminSkill[]> {
    const rows: {
      id: string;
      name: string;
      category: AdminSkill['category'];
      visible: boolean;
      trainee_count: string;
    }[] = await this.dataSource.query(`
      SELECT s.id, s.name, s.category, s.visible,
             (SELECT count(*) FROM trainee_skills ts WHERE ts.skill_id = s.id) AS trainee_count
      FROM skills s`);
    return sortSkills(rows).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      visible: row.visible,
      traineeCount: Number(row.trainee_count),
      taskCount: 0,
    }));
  }

  async create(input: CreateSkillInput, actorId: string): Promise<AdminSkill> {
    return this.dataSource.transaction(async (manager) => {
      await this.assertNameFree(manager, input.name);
      const skill = await manager
        .getRepository(Skill)
        .save(manager.getRepository(Skill).create({ ...input, visible: true }));
      await this.record(manager, actorId, 'skill.create', skill);
      return this.adminSkill(manager, skill.id);
    });
  }

  async update(id: string, input: UpdateSkillInput, actorId: string): Promise<AdminSkill> {
    return this.dataSource.transaction(async (manager) => {
      const skill = await this.find(manager, id);
      const before = { name: skill.name, category: skill.category, visible: skill.visible };
      if (input.name !== undefined && input.name !== skill.name) {
        await this.assertNameFree(manager, input.name, id);
        skill.name = input.name;
      }
      if (input.category !== undefined) skill.category = input.category;
      if (input.visible !== undefined) skill.visible = input.visible;
      await manager.getRepository(Skill).save(skill);
      await this.record(manager, actorId, 'skill.update', skill, { before });
      return this.adminSkill(manager, id);
    });
  }

  /**
   * Moves every profile and project from one skill to another, then removes
   * the first. A profile that already lists the target keeps its own level.
   */
  async merge(id: string, intoId: string, actorId: string): Promise<AdminSkill[]> {
    if (id === intoId) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Choose a different skill to merge into.',
      );
    }
    await this.dataSource.transaction(async (manager) => {
      const [source, target] = await Promise.all([
        this.find(manager, id),
        this.find(manager, intoId),
      ]);
      const profiles: { count: string }[] = await manager.query(
        `SELECT count(*) FROM trainee_skills WHERE skill_id = $1`,
        [id],
      );
      await manager.query(
        `DELETE FROM trainee_skills ts WHERE ts.skill_id = $1 AND EXISTS (
           SELECT 1 FROM trainee_skills other
           WHERE other.trainee_profile_id = ts.trainee_profile_id AND other.skill_id = $2)`,
        [id, intoId],
      );
      await manager.query(`UPDATE trainee_skills SET skill_id = $2 WHERE skill_id = $1`, [
        id,
        intoId,
      ]);
      await manager.query(
        `INSERT INTO portfolio_project_skills (project_id, skill_id)
         SELECT project_id, $2 FROM portfolio_project_skills WHERE skill_id = $1
         ON CONFLICT DO NOTHING`,
        [id, intoId],
      );
      await manager.getRepository(Skill).delete(id);
      await this.record(manager, actorId, 'skill.merge', target, {
        merged: { id: source.id, name: source.name },
        profiles: Number(profiles[0]?.count ?? 0),
      });
    });
    return this.adminSkills();
  }

  private async adminSkill(manager: EntityManager, id: string): Promise<AdminSkill> {
    const skill = await this.find(manager, id);
    const rows: { count: string }[] = await manager.query(
      `SELECT count(*) FROM trainee_skills WHERE skill_id = $1`,
      [id],
    );
    return {
      ...toSkillView(skill),
      visible: skill.visible,
      traineeCount: Number(rows[0]?.count ?? 0),
      taskCount: 0,
    };
  }

  private async find(manager: EntityManager, id: string): Promise<Skill> {
    const skill = await manager.getRepository(Skill).findOneBy({ id });
    if (!skill) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Skill not found.');
    }
    return skill;
  }

  private async assertNameFree(manager: EntityManager, name: string, exceptId?: string) {
    const clash = await manager
      .getRepository(Skill)
      .createQueryBuilder('skill')
      .where('lower(skill.name) = lower(:name)', { name })
      .andWhere(exceptId ? 'skill.id <> :exceptId' : '1 = 1', { exceptId })
      .getOne();
    if (clash) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT,
        `“${clash.name}” is already in the list.`,
        [{ path: ['name'], message: `“${clash.name}” is already in the list.` }],
      );
    }
  }

  private record(
    manager: EntityManager,
    actorId: string,
    action: string,
    skill: Skill,
    extra: Record<string, unknown> = {},
  ) {
    return this.audit.record(
      {
        actorId,
        action,
        entity: 'skill',
        entityId: skill.id,
        metadata: { name: skill.name, category: skill.category, ...extra },
      },
      manager,
    );
  }
}
