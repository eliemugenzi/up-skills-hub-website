import { HttpStatus, Injectable } from '@nestjs/common';
import {
  TalentSort,
  type CourseCategory,
  type District,
  type EnrolmentStatus,
  ErrorCode,
  type MemberKind,
  type PublicProfile,
  type SkillCategory,
  type SkillLevel,
  TALENT_PAGE_SIZE,
  type TalentCard,
  type TalentListResponse,
  type TalentProgram,
  type talentListQuerySchema,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { StorageService } from '../storage/storage.service';
import { TALENT_FILE_NAME } from './trainee-profile.service';

type ListQuery = z.output<typeof talentListQuerySchema>;

/** Skills shown on a card before "+N more". */
const CARD_SKILLS = 3;
/** Skills offered in the Browse Talent filter. */
const FILTER_SKILLS = 10;

/** Where the public pages load a profile file from (only while the profile is public). */
export const publicFileUrl = (name: string) => `/api/talent/files/${name}`;

/**
 * What makes a profile public (FR-TAL-03): an active account, the switch on,
 * a photo, a bio and at least one skill. The slug is set once all of that
 * was first true. `p` is trainee_profiles, `u` users.
 */
const PUBLIC = `
  u.status = 'ACTIVE'
  AND p.show_publicly
  AND p.slug IS NOT NULL
  AND p.photo_url IS NOT NULL
  AND btrim(coalesce(p.bio, '')) <> ''
  AND EXISTS (SELECT 1 FROM trainee_skills ts WHERE ts.trainee_profile_id = p.id)`;

interface ProfileRow {
  id: string;
  slug: string;
  full_name: string;
  kind: MemberKind;
  photo_url: string | null;
  headline: string | null;
  district: District | null;
  bio: string | null;
}

/** Per-profile rating and completed-task numbers (`p` is trainee_profiles). */
const STATS = `
  SELECT (SELECT round(avg(r.stars)::numeric, 1)::float FROM ratings r
          WHERE r.ratee_user_id = p.user_id AND NOT r.hidden) AS rating_average,
         (SELECT count(*)::int FROM ratings r
          WHERE r.ratee_user_id = p.user_id AND NOT r.hidden) AS rating_count,
         (SELECT count(*)::int FROM applications a JOIN tasks t ON t.id = a.task_id
          WHERE a.trainee_profile_id = p.id AND a.status = 'SELECTED'
            AND t.status = 'COMPLETED') AS completed_tasks`;

interface Stats {
  rating_average: number | null;
  rating_count: number;
  completed_tasks: number;
}

const ratingOf = (row: Stats) =>
  row.rating_average !== null ? { average: row.rating_average, count: row.rating_count } : null;

/**
 * M1 Browse Talent and M2 the public profile (FR-TAL-01–03, FR-PRF-01–02).
 * Only public profiles are reachable, and never with phone, email or the
 * member ID. Ratings count only visible reviews from employers; an
 * unrated trainee shows "New talent" and sorts after rated ones.
 */
@Injectable()
export class TalentService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
  ) {}

  async list(query: ListQuery): Promise<TalentListResponse> {
    const params: unknown[] = [];
    const param = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };
    const where = [PUBLIC];
    if (query.skill.length) {
      where.push(`EXISTS (SELECT 1 FROM trainee_skills ts
        WHERE ts.trainee_profile_id = p.id AND ts.skill_id = ANY(${param(query.skill)}::uuid[]))`);
    }
    if (query.category) {
      where.push(`EXISTS (SELECT 1 FROM enrolments e JOIN programs pr ON pr.id = e.program_id
        WHERE e.trainee_profile_id = p.id AND pr.category = ${param(query.category)})`);
    }
    if (query.q) {
      const like = param(`%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      where.push(`(p.full_name ILIKE ${like} OR p.headline ILIKE ${like} OR EXISTS (
        SELECT 1 FROM trainee_skills ts JOIN skills s ON s.id = ts.skill_id
        WHERE ts.trainee_profile_id = p.id AND s.name ILIKE ${like}))`);
    }
    if (query.minRating !== undefined) {
      where.push(`st.rating_average >= ${param(query.minRating)}`);
    }

    const from = `FROM trainee_profiles p JOIN users u ON u.id = p.user_id
                  CROSS JOIN LATERAL (${STATS}) st
                  WHERE ${where.join(' AND ')}`;
    const order =
      query.sort === TalentSort.TOP_RATED
        ? 'st.rating_average DESC NULLS LAST, st.rating_count DESC, p.created_at DESC'
        : query.sort === TalentSort.MOST_TASKS
          ? 'st.completed_tasks DESC, p.created_at DESC'
          : 'p.created_at DESC';
    const [{ count }] = (await this.dataSource.query(
      `SELECT count(*)::int AS count ${from}`,
      params,
    )) as [{ count: number }];
    const page = Math.min(query.page, Math.max(1, Math.ceil(count / TALENT_PAGE_SIZE)));
    const rows = (await this.dataSource.query(
      `SELECT p.id, p.slug, p.full_name, p.kind, p.photo_url, p.headline, p.district, p.bio, st.*
       ${from}
       ORDER BY ${order}, p.id
       LIMIT ${TALENT_PAGE_SIZE} OFFSET ${(page - 1) * TALENT_PAGE_SIZE}`,
      params,
    )) as (ProfileRow & Stats)[];

    const ids = rows.map((row) => row.id);
    const [skills, programs, skillCounts] = await Promise.all([
      this.skillsOf(ids),
      this.programsOf(ids),
      this.skillCounts(),
    ]);
    return {
      talent: rows.map((row): TalentCard => {
        const own = skills.get(row.id) ?? [];
        return {
          slug: row.slug,
          fullName: row.full_name,
          kind: row.kind,
          photoUrl: row.photo_url ? publicFileUrl(row.photo_url) : null,
          headline: row.headline,
          district: row.district,
          skills: own
            .slice(0, CARD_SKILLS)
            .map(({ id, name, category }) => ({ id, name, category })),
          skillCount: own.length,
          program: programs.get(row.id) ?? null,
          rating: ratingOf(row),
          completedTasks: row.completed_tasks,
        };
      }),
      total: count,
      page,
      pageSize: TALENT_PAGE_SIZE,
      skillCounts,
    };
  }

  async profile(slug: string): Promise<PublicProfile> {
    const [row] = (await this.dataSource.query(
      `SELECT p.id, p.user_id, p.slug, p.full_name, p.kind, p.photo_url, p.headline, p.district,
              p.bio, st.*
       FROM trainee_profiles p JOIN users u ON u.id = p.user_id CROSS JOIN LATERAL (${STATS}) st
       WHERE p.slug = $1 AND ${PUBLIC}`,
      [slug],
    )) as (ProfileRow & Stats & { user_id: string })[];
    if (!row) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Profile not found.');
    }
    const [skills, programs, projects, completed, reviews] = await Promise.all([
      this.skillsOf([row.id]),
      this.programsOf([row.id]),
      this.projectsOf(row.id),
      this.completedOf(row.id),
      this.dataSource.query(
        `SELECT e.name AS employer, (r.created_at AT TIME ZONE 'Africa/Kigali')::date::text AS date,
                r.stars, r.comment, r.tags
         FROM ratings r JOIN tasks t ON t.id = r.task_id
         JOIN employer_profiles e ON e.id = t.employer_profile_id
         WHERE r.ratee_user_id = $1 AND r.direction = 'EMPLOYER_TO_TRAINEE' AND NOT r.hidden
         ORDER BY r.created_at DESC LIMIT 20`,
        [row.user_id],
      ) as Promise<PublicProfile['reviews']>,
    ]);
    return {
      slug: row.slug,
      fullName: row.full_name,
      kind: row.kind,
      photoUrl: row.photo_url ? publicFileUrl(row.photo_url) : null,
      headline: row.headline,
      district: row.district,
      bio: row.bio ?? '',
      skills: skills.get(row.id) ?? [],
      projects,
      program: programs.get(row.id) ?? null,
      rating: ratingOf(row),
      completedTasks: completed,
      reviews,
    };
  }

  /** M2: the trainee's completed tasks, newest first, with the employer's stars if visible. */
  private async completedOf(profileId: string): Promise<PublicProfile['completedTasks']> {
    const rows = (await this.dataSource.query(
      `SELECT t.title, e.name AS employer,
              (coalesce(t.completed_at, t.updated_at) AT TIME ZONE 'Africa/Kigali')::date::text AS completed_on,
              r.stars
       FROM applications a JOIN tasks t ON t.id = a.task_id
       JOIN employer_profiles e ON e.id = t.employer_profile_id
       LEFT JOIN ratings r ON r.task_id = t.id AND r.direction = 'EMPLOYER_TO_TRAINEE' AND NOT r.hidden
       WHERE a.trainee_profile_id = $1 AND a.status = 'SELECTED' AND t.status = 'COMPLETED'
       ORDER BY coalesce(t.completed_at, t.updated_at) DESC LIMIT 20`,
      [profileId],
    )) as { title: string; employer: string; completed_on: string; stars: number | null }[];
    return rows.map((row) => ({
      title: row.title,
      employer: row.employer,
      completedOn: row.completed_on,
      rating: row.stars,
    }));
  }

  /** A photo or project image of a profile that is public right now; otherwise nothing. */
  async publicFile(name: string) {
    if (!TALENT_FILE_NAME.test(name)) return null;
    const [found] = (await this.dataSource.query(
      `SELECT 1 FROM trainee_profiles p JOIN users u ON u.id = p.user_id
       WHERE ${PUBLIC} AND (p.photo_url = $1 OR EXISTS (
         SELECT 1 FROM portfolio_projects pp
         WHERE pp.trainee_profile_id = p.id AND $1 = ANY(pp.image_urls)))
       LIMIT 1`,
      [name],
    )) as unknown[];
    return found ? this.storage.get(`talent/${name}`) : null;
  }

  private async skillsOf(profileIds: string[]) {
    const bySkill = new Map<
      string,
      { id: string; name: string; category: SkillCategory; level: SkillLevel }[]
    >();
    if (!profileIds.length) return bySkill;
    const rows = (await this.dataSource.query(
      `SELECT ts.trainee_profile_id, s.id, s.name, s.category, ts.level
       FROM trainee_skills ts JOIN skills s ON s.id = ts.skill_id
       WHERE ts.trainee_profile_id = ANY($1::uuid[])
       ORDER BY ts.sort_order`,
      [profileIds],
    )) as {
      trainee_profile_id: string;
      id: string;
      name: string;
      category: SkillCategory;
      level: SkillLevel;
    }[];
    for (const { trainee_profile_id: owner, ...skill } of rows) {
      bySkill.set(owner, [...(bySkill.get(owner) ?? []), skill]);
    }
    return bySkill;
  }

  /** Each person's latest program, as shown on their card and profile. */
  private async programsOf(profileIds: string[]) {
    const byProfile = new Map<string, NonNullable<TalentProgram>>();
    if (!profileIds.length) return byProfile;
    const rows = (await this.dataSource.query(
      `SELECT DISTINCT ON (e.trainee_profile_id)
              e.trainee_profile_id, coalesce(o.label, pr.name) AS name, pr.category,
              e.status, to_char(e.completed_on, 'YYYY-MM-DD') AS completed_on
       FROM enrolments e
       JOIN programs pr ON pr.id = e.program_id
       LEFT JOIN program_options o ON o.id = e.program_option_id
       WHERE e.trainee_profile_id = ANY($1::uuid[]) AND e.status <> 'WITHDRAWN'
       ORDER BY e.trainee_profile_id, e.created_at DESC`,
      [profileIds],
    )) as {
      trainee_profile_id: string;
      name: string;
      category: CourseCategory;
      status: EnrolmentStatus;
      completed_on: string | null;
    }[];
    for (const row of rows) {
      byProfile.set(row.trainee_profile_id, {
        name: row.name,
        category: row.category,
        status: row.status,
        completedOn: row.completed_on,
      });
    }
    return byProfile;
  }

  private async projectsOf(profileId: string): Promise<PublicProfile['projects']> {
    const rows = (await this.dataSource.query(
      `SELECT pp.id, pp.title, pp.description, pp.link, pp.image_urls,
              coalesce(json_agg(json_build_object('id', s.id, 'name', s.name, 'category', s.category)
                ORDER BY s.name) FILTER (WHERE s.id IS NOT NULL), '[]') AS technologies
       FROM portfolio_projects pp
       LEFT JOIN portfolio_project_skills pps ON pps.project_id = pp.id
       LEFT JOIN skills s ON s.id = pps.skill_id
       WHERE pp.trainee_profile_id = $1
       GROUP BY pp.id
       ORDER BY pp.sort_order`,
      [profileId],
    )) as {
      id: string;
      title: string;
      description: string;
      link: string | null;
      image_urls: string[];
      technologies: { id: string; name: string; category: SkillCategory }[];
    }[];
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      link: row.link,
      technologies: row.technologies,
      images: row.image_urls.map(publicFileUrl),
    }));
  }

  private async skillCounts() {
    const rows = (await this.dataSource.query(
      `SELECT s.id, s.name, s.category, count(*)::int AS count
       FROM trainee_skills ts
       JOIN skills s ON s.id = ts.skill_id
       JOIN trainee_profiles p ON p.id = ts.trainee_profile_id
       JOIN users u ON u.id = p.user_id
       WHERE ${PUBLIC}
       GROUP BY s.id
       ORDER BY count(*) DESC, s.name
       LIMIT ${FILTER_SKILLS}`,
    )) as { id: string; name: string; category: SkillCategory; count: number }[];
    return rows;
  }
}
