import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AssignmentSummary,
  ErrorCode,
  type InternshipTrack,
  type MemberKind,
  Role,
  type TrainerAssignmentSource,
  type TrainerAssignmentView,
  type TrainerChoice,
  type TrainerPerson,
  type TrainerPlanItem,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import {
  type AssignedPersonLine,
  traineeTrainerChangedEmail,
  trainerAssignedEmail,
  trainerUnassignedEmail,
} from '../mailer/templates';
import { User } from '../users/user.entity';
import { TrainerAssignmentHistory } from './trainer-assignment-history.entity';
import { TrainerAssignment } from './trainer-assignment.entity';
import { TrainerSubject } from './trainer-subject.entity';

/** What decides who can teach an enrolment: its program and level code, or the intern's area. */
export interface SubjectFacts {
  programId: string;
  internship: boolean;
  /** A language level's own code (EN, FR); null for other programs. */
  levelCode: string | null;
  track: InternshipTrack | null;
}

/** An enrolment with what assignment needs to know about it. */
interface EnrolmentFacts extends SubjectFacts {
  enrolmentId: string;
  programName: string;
  programCode: string | null;
  optionLabel: string | null;
  status: string;
  profileId: string;
  fullName: string;
  memberId: string;
  email: string | null;
  assignmentId: string | null;
  trainerId: string | null;
}

interface ActiveTrainer {
  id: string;
  name: string;
  email: string;
  subjects: TrainerSubject[];
  activeCount: number;
}

/** FR-TRA-02: a subject row covers an enrolment. A program row with no level code covers every level. */
export function teaches(
  subject: Pick<TrainerSubject, 'programId' | 'levelCode' | 'internshipTrack'>,
  facts: SubjectFacts,
): boolean {
  if (subject.internshipTrack) return facts.internship && subject.internshipTrack === facts.track;
  return (
    !facts.internship &&
    subject.programId === facts.programId &&
    (!subject.levelCode || subject.levelCode === facts.levelCode)
  );
}

/**
 * FR-TRA-02: of the active trainers who teach it, the one with the fewest
 * active trainees; ties go to the name first in the alphabet. Null when
 * nobody teaches it (the account is then created Unassigned, FR-TRA-04).
 */
export function suggestTrainer(
  facts: SubjectFacts,
  trainers: {
    id: string;
    name: string;
    activeCount: number;
    subjects: Pick<TrainerSubject, 'programId' | 'levelCode' | 'internshipTrack'>[];
  }[],
): string | null {
  const matching = trainers.filter((trainer) => trainer.subjects.some((s) => teaches(s, facts)));
  matching.sort((a, b) => a.activeCount - b.activeCount || a.name.localeCompare(b.name));
  return matching[0]?.id ?? null;
}

/** The code shown next to a program: FD, EN for an English level, ICT for an intern. */
export function codeOf(facts: SubjectFacts & { programCode: string | null }): string | null {
  if (facts.internship) return facts.track;
  return facts.levelCode ?? facts.programCode;
}

const invalid = (message: string, field = 'trainerId') =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, {
    fieldErrors: { [field]: message },
  });

const ENROLMENT_FACTS_SQL = `
  SELECT e.id AS "enrolmentId", e.program_id AS "programId", p.kind = 'INTERNSHIP' AS "internship",
         o.code AS "levelCode", CASE WHEN p.kind = 'INTERNSHIP' THEN COALESCE(e.internship_track::text, 'OF') END AS "track",
         p.name AS "programName", p.code AS "programCode", o.label AS "optionLabel",
         e.status AS "status", tp.id AS "profileId", tp.full_name AS "fullName",
         tp.member_id AS "memberId", u.email AS "email",
         ta.id AS "assignmentId", ta.trainer_id AS "trainerId"
    FROM enrolments e
    JOIN programs p ON p.id = e.program_id
    LEFT JOIN program_options o ON o.id = e.program_option_id
    JOIN trainee_profiles tp ON tp.id = e.trainee_profile_id
    JOIN users u ON u.id = tp.user_id
    LEFT JOIN trainer_assignments ta ON ta.enrolment_id = e.id`;

/**
 * SRD 5.2 trainer assignment: suggestions when an account is created,
 * changes (single and bulk) with a reason and history, giving a new
 * trainer the Unassigned people they teach, and the views the Admin and
 * the trainer read. Emails go after the change is saved; a failed email
 * is logged and never undoes it.
 */
@Injectable()
export class TrainerAssignmentsService {
  private readonly logger = new Logger(TrainerAssignmentsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // ── Trainers to choose from ───────────────────────────────────────────

  /** Active trainers with what they teach and how many active people they have. */
  async activeTrainers(manager: EntityManager = this.dataSource.manager): Promise<ActiveTrainer[]> {
    const users = await manager
      .getRepository(User)
      .find({ where: { role: Role.TRAINER, status: UserStatus.ACTIVE }, order: { name: 'ASC' } });
    if (!users.length) return [];
    const ids = users.map((user) => user.id);
    const [subjects, counts] = await Promise.all([
      manager.getRepository(TrainerSubject).findBy({ trainerId: In(ids) }),
      this.activeCounts(manager, ids),
    ]);
    return users.map((user) => ({
      id: user.id,
      name: user.name ?? user.email ?? '',
      email: user.email ?? '',
      subjects: subjects.filter((subject) => subject.trainerId === user.id),
      activeCount: counts.get(user.id) ?? 0,
    }));
  }

  /** People in active enrolments, on active accounts, per trainer (Q20: shown when choosing). */
  async activeCounts(manager: EntityManager, trainerIds: string[]): Promise<Map<string, number>> {
    if (!trainerIds.length) return new Map();
    const rows: { trainerId: string; count: number }[] = await manager.query(
      `SELECT ta.trainer_id AS "trainerId", count(*)::int AS "count"
         FROM trainer_assignments ta
         JOIN enrolments e ON e.id = ta.enrolment_id
         JOIN trainee_profiles tp ON tp.id = e.trainee_profile_id
         JOIN users u ON u.id = tp.user_id
        WHERE ta.trainer_id = ANY($1) AND e.status = 'ACTIVE' AND u.status <> 'DEACTIVATED'
        GROUP BY ta.trainer_id`,
      [trainerIds],
    );
    return new Map(rows.map((row) => [row.trainerId, row.count]));
  }

  /** AD7 and AD2: the trainers for one program or area, those who teach it first (FR-TRA-02). */
  choicesFor(facts: SubjectFacts, trainers: ActiveTrainer[]): TrainerChoice[] {
    const choices = trainers.map((trainer) => ({
      id: trainer.id,
      name: trainer.name,
      activeCount: trainer.activeCount,
      teaches: trainer.subjects.some((subject) => teaches(subject, facts)),
    }));
    return choices.sort(
      (a, b) =>
        Number(b.teaches) - Number(a.teaches) ||
        a.activeCount - b.activeCount ||
        a.name.localeCompare(b.name),
    );
  }

  /** FR-TRA-02: the plan AD7 shows before an account is created from a registration. */
  async plan(
    items: (SubjectFacts & {
      programName: string;
      programCode: string | null;
      optionLabel: string | null;
    })[],
  ): Promise<TrainerPlanItem[]> {
    if (!items.length) return [];
    const trainers = await this.activeTrainers();
    return items.map((item) => ({
      programId: item.programId,
      programName: item.programName,
      optionLabel: item.optionLabel,
      internshipTrack: item.internship ? item.track : null,
      code: codeOf(item),
      suggestedTrainerId: suggestTrainer(item, trainers),
      trainers: this.choicesFor(item, trainers),
    }));
  }

  // ── Assigning ─────────────────────────────────────────────────────────

  /**
   * FR-TRA-02/03: a trainer for each new enrolment of a new or existing
   * account: the Admin's pick for that program, or the suggestion. Nobody
   * to suggest leaves it Unassigned. No emails: the account email covers it.
   */
  async assignNew(
    manager: EntityManager,
    enrolmentIds: string[],
    picks: Map<string, string | null> | null,
    actorId: string | null,
  ): Promise<void> {
    if (!enrolmentIds.length) return;
    const facts = await this.facts(manager, enrolmentIds);
    const trainers = await this.activeTrainers(manager);
    const activeIds = new Set(trainers.map((trainer) => trainer.id));
    for (const fact of facts) {
      const suggested = suggestTrainer(fact, trainers);
      const picked = picks?.has(fact.programId) ? picks.get(fact.programId)! : undefined;
      if (picked && !activeIds.has(picked)) {
        throw invalid('Choose an active trainer from the list.');
      }
      const trainerId = picked === undefined ? suggested : picked;
      if (!trainerId) {
        // FR-TRA-04: Unassigned; a row keeps the history in one place.
        await this.save(manager, fact, null, actorId, null, null);
        continue;
      }
      const source: TrainerAssignmentSource =
        picked !== undefined && picked !== suggested ? 'MANUAL' : 'SUGGESTED';
      await this.save(manager, fact, trainerId, actorId, null, source);
      // Keeps the counts right for the next enrolment in the same batch.
      const trainer = trainers.find((candidate) => candidate.id === trainerId);
      if (trainer && fact.status === 'ACTIVE') trainer.activeCount += 1;
    }
  }

  /**
   * FR-TRA-05: change the trainer of one person's program, or of several
   * people in the same program. Null makes them Unassigned. Returns how many
   * actually changed. Emails the old trainer, the new one and each person.
   */
  async change(
    input: { enrolmentIds: string[]; trainerId: string | null; reason: string },
    actorId: string,
  ): Promise<number> {
    const outcome = await this.dataSource.transaction(async (manager) => {
      const facts = await this.facts(manager, input.enrolmentIds, true);
      if (facts.length !== new Set(input.enrolmentIds).size) {
        throw new ApiException(
          HttpStatus.NOT_FOUND,
          ErrorCode.NOT_FOUND,
          'Some of these programs were not found. Reload the page and try again.',
        );
      }
      const bulk = facts.length > 1;
      if (bulk && new Set(facts.map((fact) => this.groupKey(fact))).size > 1) {
        throw invalid('Change several people at once only within one program.', 'enrolmentIds');
      }
      let trainer: User | null = null;
      if (input.trainerId) {
        trainer = await manager.getRepository(User).findOneBy({
          id: input.trainerId,
          role: Role.TRAINER,
          status: UserStatus.ACTIVE,
        });
        if (!trainer) throw invalid('Choose an active trainer from the list.');
      }
      const source: TrainerAssignmentSource = bulk ? 'BULK' : 'MANUAL';
      const changed = facts.filter((fact) => fact.trainerId !== input.trainerId);
      for (const fact of changed) {
        await this.save(manager, fact, input.trainerId, actorId, input.reason, source);
      }
      if (changed.length) {
        await this.audit.record(
          {
            actorId,
            action: bulk ? 'trainer.bulk_assign' : 'trainer.assign',
            entity: 'TrainerAssignment',
            entityId: changed.length === 1 ? changed[0]!.enrolmentId : null,
            metadata: {
              program: changed[0]!.programName,
              people: changed.length,
              to: trainer?.name ?? null,
              reason: input.reason,
            },
          },
          manager,
        );
      }
      return { changed, trainer };
    });
    await this.notify(outcome.changed, outcome.trainer);
    return outcome.changed.length;
  }

  /**
   * A new, edited or reactivated trainer takes the Unassigned people they
   * teach (the Admin's choice for existing trainees). Active and completed
   * enrolments only; withdrawn ones and deactivated accounts are left.
   */
  async assignUnassignedTo(trainerId: string, actorId: string, reason: string): Promise<number> {
    const outcome = await this.dataSource.transaction(async (manager) => {
      const trainer = await manager
        .getRepository(User)
        .findOneBy({ id: trainerId, role: Role.TRAINER, status: UserStatus.ACTIVE });
      if (!trainer) return { changed: [] as EnrolmentFacts[], trainer: null };
      const subjects = await manager.getRepository(TrainerSubject).findBy({ trainerId });
      if (!subjects.length) return { changed: [] as EnrolmentFacts[], trainer };
      const programIds = subjects.flatMap((subject) =>
        subject.programId ? [subject.programId] : [],
      );
      if (subjects.some((subject) => subject.internshipTrack)) {
        // Internship areas: the internship program's enrolments.
        const internships: { id: string }[] = await manager.query(
          `SELECT id FROM programs WHERE kind = 'INTERNSHIP'`,
        );
        programIds.push(...internships.map((row) => row.id));
      }
      const candidates: { id: string }[] = await manager.query(
        `SELECT e.id FROM enrolments e
           JOIN trainee_profiles tp ON tp.id = e.trainee_profile_id
           JOIN users u ON u.id = tp.user_id
           LEFT JOIN trainer_assignments ta ON ta.enrolment_id = e.id
          WHERE e.status <> 'WITHDRAWN' AND u.status <> 'DEACTIVATED'
            AND ta.trainer_id IS NULL AND e.program_id = ANY($1)`,
        [[...new Set(programIds)]],
      );
      if (!candidates.length) return { changed: [] as EnrolmentFacts[], trainer };
      const facts = await this.facts(
        manager,
        candidates.map((row) => row.id),
        true,
      );
      const changed = facts.filter(
        (fact) => !fact.trainerId && subjects.some((subject) => teaches(subject, fact)),
      );
      for (const fact of changed) {
        await this.save(manager, fact, trainerId, actorId, reason, 'AUTO');
      }
      if (changed.length) {
        await this.audit.record(
          {
            actorId,
            action: 'trainer.auto_assign',
            entity: 'User',
            entityId: trainerId,
            metadata: { people: changed.length, reason },
          },
          manager,
        );
      }
      return { changed, trainer };
    });
    await this.notify(outcome.changed, outcome.trainer);
    return outcome.changed.length;
  }

  /** FR-TRA-08: a deactivated trainer's people become Unassigned (inside the caller's transaction). */
  async unassignAllOf(
    manager: EntityManager,
    trainerId: string,
    actorId: string,
  ): Promise<EnrolmentFacts[]> {
    const rows: { id: string }[] = await manager.query(
      `SELECT enrolment_id AS id FROM trainer_assignments WHERE trainer_id = $1`,
      [trainerId],
    );
    if (!rows.length) return [];
    const facts = await this.facts(
      manager,
      rows.map((row) => row.id),
      true,
    );
    for (const fact of facts) {
      await this.save(manager, fact, null, actorId, 'Trainer deactivated', null);
    }
    return facts;
  }

  /** Emails for people made Unassigned by a deactivation (after the caller's commit). */
  async notifyUnassigned(facts: EnrolmentFacts[]): Promise<void> {
    await this.notify(facts, null, false);
  }

  // ── Views ─────────────────────────────────────────────────────────────

  /** AD2 profile: trainer per program with its history, oldest program first. */
  async assignmentsOf(profileId: string): Promise<TrainerAssignmentView[]> {
    const db = this.dataSource.manager;
    const rows: (EnrolmentFacts & { trainerName: string | null })[] = await db.query(
      `SELECT f.*, t.name AS "trainerName" FROM (${ENROLMENT_FACTS_SQL}
          WHERE e.trainee_profile_id = $1 AND e.status <> 'WITHDRAWN'
          ORDER BY e.created_at, p.name) f
         LEFT JOIN users t ON t.id = f."trainerId"`,
      [profileId],
    );
    const assignmentIds = rows.flatMap((row) => (row.assignmentId ? [row.assignmentId] : []));
    const history = assignmentIds.length
      ? await db.getRepository(TrainerAssignmentHistory).find({
          where: { assignmentId: In(assignmentIds) },
          relations: { fromTrainer: true, toTrainer: true, changer: true },
          order: { changedAt: 'DESC' },
        })
      : [];
    return rows.map((row) => ({
      enrolmentId: row.enrolmentId,
      programId: row.programId,
      programName: row.programName,
      optionLabel: row.optionLabel,
      internshipTrack: row.internship ? row.track : null,
      code: codeOf(row),
      trainer: row.trainerId ? { id: row.trainerId, name: row.trainerName ?? '' } : null,
      history: history
        .filter((entry) => entry.assignmentId === row.assignmentId)
        .map((entry) => ({
          at: entry.changedAt.toISOString(),
          from: entry.fromTrainer ? staffName(entry.fromTrainer) : null,
          to: entry.toTrainer ? staffName(entry.toTrainer) : null,
          by: entry.changer ? staffName(entry.changer) : null,
          reason: entry.reason,
          source: entry.source,
        })),
    }));
  }

  /** AD2 list: each person's trainer per program (not withdrawn). */
  async summariesOf(profileIds: string[]): Promise<Map<string, AssignmentSummary[]>> {
    const result = new Map<string, AssignmentSummary[]>();
    if (!profileIds.length) return result;
    const rows: (EnrolmentFacts & { trainerName: string | null })[] =
      await this.dataSource.manager.query(
        `SELECT f.*, t.name AS "trainerName" FROM (${ENROLMENT_FACTS_SQL}
            WHERE e.trainee_profile_id = ANY($1) AND e.status <> 'WITHDRAWN'
            ORDER BY e.created_at, p.name) f
           LEFT JOIN users t ON t.id = f."trainerId"`,
        [profileIds],
      );
    for (const row of rows) {
      const list = result.get(row.profileId) ?? [];
      list.push({
        enrolmentId: row.enrolmentId,
        programId: row.programId,
        programName: row.programName,
        code: codeOf(row),
        trainer: row.trainerId ? { id: row.trainerId, name: row.trainerName ?? '' } : null,
      });
      result.set(row.profileId, list);
    }
    return result;
  }

  /**
   * FR-TRA-04: active accounts with an active program that has no trainer.
   * The same condition the AD2 "Unassigned" filter uses.
   */
  async unassignedCount(): Promise<number> {
    const [row]: { count: number }[] = await this.dataSource.manager.query(
      `SELECT count(DISTINCT tp.id)::int AS count
         FROM trainee_profiles tp
         JOIN users u ON u.id = tp.user_id
        WHERE u.status <> 'DEACTIVATED' AND ${UNASSIGNED_CONDITION}`,
    );
    return row?.count ?? 0;
  }

  /** TR2 (FR-TRA-09): only the people assigned to this trainer, no contact details. */
  async peopleOf(trainerId: string): Promise<TrainerPerson[]> {
    const rows: (EnrolmentFacts & {
      kind: MemberKind;
      startedOn: string | null;
      completedOn: string | null;
      assignedAt: Date;
    })[] = await this.dataSource.manager.query(
      `SELECT f.*, tp.kind AS "kind", e.started_on::text AS "startedOn",
              e.completed_on::text AS "completedOn", ta.assigned_at AS "assignedAt"
         FROM (${ENROLMENT_FACTS_SQL}
              WHERE ta.trainer_id = $1 AND e.status <> 'WITHDRAWN' AND u.status <> 'DEACTIVATED') f
         JOIN enrolments e ON e.id = f."enrolmentId"
         JOIN trainee_profiles tp ON tp.id = e.trainee_profile_id
         JOIN trainer_assignments ta ON ta.enrolment_id = e.id
        ORDER BY (e.status = 'ACTIVE') DESC, f."fullName"`,
      [trainerId],
    );
    return rows.map((row) => ({
      enrolmentId: row.enrolmentId,
      fullName: row.fullName,
      memberId: row.memberId,
      kind: row.kind,
      programName: row.programName,
      optionLabel: row.optionLabel,
      internshipTrack: row.internship ? row.track : null,
      code: codeOf(row),
      startedOn: row.startedOn,
      completedOn: row.completedOn,
      assignedAt: new Date(row.assignedAt).toISOString(),
    }));
  }

  /** I2: the intern's mentor is the trainer of their internship enrolment. */
  async trainerOfEnrolment(enrolmentId: string): Promise<User | null> {
    const assignment = await this.dataSource.manager
      .getRepository(TrainerAssignment)
      .findOne({ where: { enrolmentId }, relations: { trainer: true } });
    const trainer = assignment?.trainer ?? null;
    return trainer && trainer.status === UserStatus.ACTIVE ? trainer : null;
  }

  // ── Internals ─────────────────────────────────────────────────────────

  private async facts(
    manager: EntityManager,
    enrolmentIds: string[],
    lock = false,
  ): Promise<EnrolmentFacts[]> {
    if (!enrolmentIds.length) return [];
    if (lock) {
      // Two admins changing the same people at once: the second waits.
      await manager.query(`SELECT id FROM enrolments WHERE id = ANY($1) ORDER BY id FOR UPDATE`, [
        enrolmentIds,
      ]);
    }
    return manager.query(`${ENROLMENT_FACTS_SQL} WHERE e.id = ANY($1) ORDER BY tp.full_name`, [
      enrolmentIds,
    ]);
  }

  /** Bulk changes are for one program (and one language, or one area). */
  private groupKey(fact: SubjectFacts): string {
    return fact.internship ? `T:${fact.track}` : `P:${fact.programId}:${fact.levelCode ?? ''}`;
  }

  /** Writes the assignment and a history line. */
  private async save(
    manager: EntityManager,
    fact: EnrolmentFacts,
    trainerId: string | null,
    actorId: string | null,
    reason: string | null,
    source: TrainerAssignmentSource | null,
  ): Promise<void> {
    const repo = manager.getRepository(TrainerAssignment);
    let assignmentId = fact.assignmentId;
    if (assignmentId) {
      await repo.update(assignmentId, {
        trainerId,
        assignedBy: actorId,
        assignedAt: new Date(),
        source,
      });
    } else {
      const saved = await repo.save(
        repo.create({
          enrolmentId: fact.enrolmentId,
          trainerId,
          assignedBy: actorId,
          assignedAt: new Date(),
          source,
        }),
      );
      assignmentId = saved.id;
      fact.assignmentId = saved.id;
    }
    // A new Unassigned row with nothing before it is not worth a history line.
    if (!trainerId && !fact.trainerId && !reason) return;
    await manager.getRepository(TrainerAssignmentHistory).insert({
      assignmentId,
      fromTrainerId: fact.trainerId,
      toTrainerId: trainerId,
      changedBy: actorId,
      reason,
      source,
      movedPendingRequests: false,
      changedAt: new Date(),
    });
  }

  /** FR-TRA-07: one email per trainer (all their people at once) and one per person. */
  private async notify(
    changed: EnrolmentFacts[],
    newTrainer: User | null,
    tellNewTrainer = true,
  ): Promise<void> {
    if (!changed.length) return;
    const line = (fact: EnrolmentFacts): AssignedPersonLine => ({
      fullName: fact.fullName,
      memberId: fact.memberId,
      program: fact.optionLabel ? `${fact.programName} · ${fact.optionLabel}` : fact.programName,
    });
    const oldIds = [
      ...new Set(changed.flatMap((fact) => (fact.trainerId ? [fact.trainerId] : []))),
    ];
    const oldTrainers = oldIds.length
      ? await this.dataSource.getRepository(User).findBy({ id: In(oldIds) })
      : [];
    const sends: Promise<void>[] = [];
    for (const old of oldTrainers) {
      if (!old.email || old.id === newTrainer?.id) continue;
      const people = changed.filter((fact) => fact.trainerId === old.id).map(line);
      sends.push(this.mailer.send(old.email, trainerUnassignedEmail(staffName(old), people)));
    }
    if (tellNewTrainer && newTrainer?.email) {
      sends.push(
        this.mailer.send(
          newTrainer.email,
          trainerAssignedEmail(staffName(newTrainer), changed.map(line), this.trainerUrl()),
        ),
      );
    }
    for (const fact of changed) {
      if (!fact.email) continue;
      sends.push(
        this.mailer.send(
          fact.email,
          traineeTrainerChangedEmail(
            fact.fullName,
            line(fact).program,
            newTrainer ? staffName(newTrainer) : null,
          ),
        ),
      );
    }
    const results = await Promise.allSettled(sends);
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed) this.logger.warn(`${failed} trainer assignment emails were not sent`);
  }

  private trainerUrl() {
    return new URL('/trainer/people', this.config.get('WEB_ORIGIN', { infer: true })).toString();
  }
}

/** An active enrolment with no trainer (used by the count and the AD2 filter). */
export const UNASSIGNED_CONDITION = `EXISTS (
  SELECT 1 FROM enrolments ue
    LEFT JOIN trainer_assignments uta ON uta.enrolment_id = ue.id
   WHERE ue.trainee_profile_id = tp.id AND ue.status = 'ACTIVE' AND uta.trainer_id IS NULL)`;

export function staffName(user: Pick<User, 'name' | 'email'>): string {
  return user.name ?? user.email ?? 'Staff';
}
