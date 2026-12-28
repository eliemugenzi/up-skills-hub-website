import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ErrorCode,
  INTERNSHIP_TRACKS,
  type InviteTrainerInput,
  Role,
  type Trainer,
  type TrainerDeactivatedResponse,
  type TrainerMe,
  type TrainerSavedResponse,
  type TrainerSubject as TrainerSubjectInput,
  type TrainerSubjectView,
  trainerSubjectKey,
  type UpdateTrainerInput,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { Session } from '../auth/session.entity';
import { MailerService } from '../mailer/mailer.service';
import { adminNewPasswordEmail, trainerAccountEmail } from '../mailer/templates';
import { Program } from '../programs/program.entity';
import { adminUserStatus } from '../users/admin-users.service';
import { User } from '../users/user.entity';
import { TrainerAssignmentsService } from './trainer-assignments.service';
import { TrainerSubject } from './trainer-subject.entity';

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'This trainer was not found.');
const wrongStatus = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, message);
const badSubjects = (message: string) =>
  new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, {
    fieldErrors: { subjects: message },
  });
const emailNotSent = () =>
  new ApiException(
    HttpStatus.SERVICE_UNAVAILABLE,
    ErrorCode.EMAIL_NOT_SENT,
    'The email could not be sent, so nothing was changed. Please try again.',
  );

/** Area names for emails; the web app has its own (translated) names. */
const TRACK_NAMES: Record<(typeof INTERNSHIP_TRACKS)[number], string> = {
  ICT: 'Internship: ICT & Technology',
  BM: 'Internship: Business & Management',
  OF: 'Internship: Other fields',
};

/**
 * AD11 Staff → trainers (SRD 5.2, FR-ADM-14). A trainer is a staff account
 * with role TRAINER: invited with a temporary password (sent inside the
 * transaction, so a failed email changes nothing), signs in at the staff
 * login with an emailed code, and sees only their own people. Inviting,
 * editing or reactivating a trainer gives them the Unassigned people they
 * teach; deactivating one makes their people Unassigned (FR-TRA-08).
 */
@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly assignments: TrainerAssignmentsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(): Promise<Trainer[]> {
    const users = await this.dataSource
      .getRepository(User)
      .find({ where: { role: Role.TRAINER }, order: { name: 'ASC' } });
    const views = await this.views(this.dataSource.manager, users);
    const order = { ACTIVE: 0, INVITED: 1, DEACTIVATED: 2 } as const;
    return views.sort((a, b) => order[a.status] - order[b.status]);
  }

  /** Every program and area a trainer can be given, for the invite dialog. */
  async subjectOptions(): Promise<TrainerSubjectView[]> {
    const programs = await this.dataSource.getRepository(Program).find({
      where: { kind: 'TRAINING' },
      relations: { options: true },
      order: { name: 'ASC' },
    });
    const subjects: TrainerSubjectView[] = [];
    for (const program of programs) {
      const levelCodes = [
        ...new Set((program.options ?? []).flatMap((option) => (option.code ? [option.code] : []))),
      ].sort();
      if (levelCodes.length && !program.code) {
        // English & French levels: one subject per language.
        for (const code of levelCodes) {
          subjects.push({
            programId: program.id,
            levelCode: code,
            track: null,
            programName: program.name,
            code,
          });
        }
      } else {
        subjects.push({
          programId: program.id,
          levelCode: null,
          track: null,
          programName: program.name,
          code: program.code,
        });
      }
    }
    for (const track of INTERNSHIP_TRACKS) {
      subjects.push({ programId: null, levelCode: null, track, programName: null, code: track });
    }
    return subjects;
  }

  async invite(meId: string, input: InviteTrainerInput): Promise<TrainerSavedResponse> {
    const email = input.email.trim().toLowerCase();
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    let trainerId: string;
    try {
      trainerId = await this.dataSource.transaction(async (manager) => {
        const users = manager.getRepository(User);
        const existing = await users.findOneBy({ email });
        if (existing) {
          throw new ApiException(
            HttpStatus.CONFLICT,
            ErrorCode.EMAIL_TAKEN,
            existing.role === Role.TRAINER
              ? 'A trainer with this email already exists.'
              : 'This email is used by another account. Use another email.',
            { fieldErrors: { email: 'This email is already used.' } },
          );
        }
        const user = await users.save(
          users.create({
            role: Role.TRAINER,
            email,
            phone: null,
            name: input.name.trim(),
            passwordHash,
            status: UserStatus.ACTIVE,
            mustChangePassword: true,
          }),
        );
        const subjects = await this.saveSubjects(manager, user.id, input.subjects);
        await this.record(manager, meId, 'trainer.create', user.id, {
          subjects: subjects.map(describe),
        });
        // Inside the transaction: if the email fails, the account is rolled back.
        await this.mailer.send(
          email,
          trainerAccountEmail(
            { name: user.name!, password, subjects: subjects.map(describe) },
            this.loginUrl(),
          ),
        );
        return user.id;
      });
    } catch (cause) {
      if (cause instanceof ApiException) throw cause;
      this.logger.warn(`Trainer invitation not sent: ${(cause as Error).message}`);
      throw emailNotSent();
    }
    const assigned = await this.assignments.assignUnassignedTo(
      trainerId,
      meId,
      'New trainer for this program',
    );
    return { trainer: await this.view(trainerId), assigned };
  }

  async update(meId: string, id: string, input: UpdateTrainerInput): Promise<TrainerSavedResponse> {
    await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, id);
      await manager.getRepository(User).update(id, { name: input.name.trim() });
      await manager.getRepository(TrainerSubject).delete({ trainerId: id });
      const subjects = await this.saveSubjects(manager, id, input.subjects);
      await this.record(manager, meId, 'trainer.update', id, {
        name: user.name === input.name.trim() ? undefined : input.name.trim(),
        subjects: subjects.map(describe),
      });
    });
    // Removing a subject keeps the people already assigned (change them in Trainees).
    const assigned = await this.assignments.assignUnassignedTo(
      id,
      meId,
      'New trainer for this program',
    );
    return { trainer: await this.view(id), assigned };
  }

  async resendLogin(meId: string, id: string): Promise<Trainer> {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    try {
      await this.dataSource.transaction(async (manager) => {
        const user = await this.locked(manager, id);
        if (user.status !== UserStatus.ACTIVE) {
          throw wrongStatus('Reactivate this trainer before sending new login details.');
        }
        await manager.getRepository(User).update(id, { passwordHash, mustChangePassword: true });
        await this.signOutEverywhere(manager, id);
        await this.record(manager, meId, 'trainer.resend_login', id);
        await this.mailer.send(
          user.email!,
          adminNewPasswordEmail({ name: user.name, email: user.email!, password }, this.loginUrl()),
        );
      });
    } catch (cause) {
      if (cause instanceof ApiException) throw cause;
      this.logger.warn(`New login details not sent: ${(cause as Error).message}`);
      throw emailNotSent();
    }
    return this.view(id);
  }

  /** FR-TRA-08: signs them out and makes their people Unassigned, with emails. */
  async deactivate(meId: string, id: string): Promise<TrainerDeactivatedResponse> {
    const unassigned = await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, id);
      if (user.status !== UserStatus.ACTIVE) {
        throw wrongStatus('This trainer is already deactivated.');
      }
      await manager.getRepository(User).update(id, { status: UserStatus.DEACTIVATED });
      await this.signOutEverywhere(manager, id);
      const facts = await this.assignments.unassignAllOf(manager, id, meId);
      await this.record(manager, meId, 'trainer.deactivate', id, { unassigned: facts.length });
      return facts;
    });
    await this.assignments.notifyUnassigned(unassigned);
    return { trainer: await this.view(id), unassigned: unassigned.length };
  }

  async reactivate(meId: string, id: string): Promise<TrainerSavedResponse> {
    await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, id);
      if (user.status !== UserStatus.DEACTIVATED) {
        throw wrongStatus('This trainer is already active.');
      }
      await manager.getRepository(User).update(id, { status: UserStatus.ACTIVE });
      await this.record(manager, meId, 'trainer.reactivate', id);
    });
    const assigned = await this.assignments.assignUnassignedTo(id, meId, 'Trainer reactivated');
    return { trainer: await this.view(id), assigned };
  }

  /** The signed-in trainer (/trainer/account). */
  async me(trainerId: string): Promise<TrainerMe> {
    const trainer = await this.view(trainerId);
    return {
      name: trainer.name,
      email: trainer.email,
      subjects: trainer.subjects,
      activeCount: trainer.activeCount,
    };
  }

  /** /trainer/account: their own name (passwords change through /auth/password/change). */
  async updateName(trainerId: string, name: string): Promise<TrainerMe> {
    await this.dataSource.transaction(async (manager) => {
      await this.locked(manager, trainerId);
      await manager.getRepository(User).update(trainerId, { name: name.trim() });
      await this.record(manager, trainerId, 'trainer.update_own_name', trainerId);
    });
    return this.me(trainerId);
  }

  // ── Internals ─────────────────────────────────────────────────────────

  private async view(id: string): Promise<Trainer> {
    const user = await this.dataSource.getRepository(User).findOneBy({ id, role: Role.TRAINER });
    if (!user) throw notFound();
    const [view] = await this.views(this.dataSource.manager, [user]);
    return view!;
  }

  private async views(manager: EntityManager, users: User[]): Promise<Trainer[]> {
    if (!users.length) return [];
    const ids = users.map((user) => user.id);
    const [subjects, counts] = await Promise.all([
      manager.getRepository(TrainerSubject).find({
        where: { trainerId: In(ids) },
        relations: { program: true },
      }),
      this.assignments.activeCounts(manager, ids),
    ]);
    return users.map((user) => ({
      id: user.id,
      name: user.name ?? user.email ?? '',
      email: user.email ?? '',
      status: adminUserStatus(user),
      subjects: subjects
        .filter((subject) => subject.trainerId === user.id)
        .map(toSubjectView)
        .sort(bySubject),
      activeCount: counts.get(user.id) ?? 0,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    }));
  }

  /** Checks each subject against the catalogue and saves them. */
  private async saveSubjects(
    manager: EntityManager,
    trainerId: string,
    input: TrainerSubjectInput[],
  ): Promise<TrainerSubject[]> {
    const programIds = [...new Set(input.flatMap((s) => (s.programId ? [s.programId] : [])))];
    const programs = programIds.length
      ? await manager
          .getRepository(Program)
          .find({ where: { id: In(programIds) }, relations: { options: true } })
      : [];
    const repo = manager.getRepository(TrainerSubject);
    const rows: TrainerSubject[] = [];
    const seen = new Set<string>();
    for (const subject of input) {
      const key = trainerSubjectKey(subject);
      if (seen.has(key)) continue;
      seen.add(key);
      if (subject.programId) {
        const program = programs.find((p) => p.id === subject.programId);
        if (!program || program.kind !== 'TRAINING') {
          throw badSubjects('One of the programs was not found. Reload the page and try again.');
        }
        const levelCodes = (program.options ?? []).flatMap((o) => (o.code ? [o.code] : []));
        if (subject.levelCode && !levelCodes.includes(subject.levelCode)) {
          throw badSubjects(`${program.name} has no ${subject.levelCode} levels.`);
        }
        rows.push(
          repo.create({
            trainerId,
            programId: program.id,
            program,
            levelCode: subject.levelCode,
            internshipTrack: null,
          }),
        );
      } else {
        rows.push(
          repo.create({
            trainerId,
            programId: null,
            levelCode: null,
            internshipTrack: subject.track,
          }),
        );
      }
    }
    const saved = await repo.save(rows);
    return saved.map((row, index) => Object.assign(row, { program: rows[index]!.program }));
  }

  private async locked(manager: EntityManager, id: string): Promise<User> {
    const user = await manager
      .getRepository(User)
      .createQueryBuilder('user')
      .setLock('pessimistic_write')
      .where('user.id = :id AND user.role = :role', { id, role: Role.TRAINER })
      .getOne();
    if (!user) throw notFound();
    return user;
  }

  private async record(
    manager: EntityManager,
    actorId: string,
    action: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.audit.record({ actorId, action, entity: 'User', entityId, metadata }, manager);
  }

  private async signOutEverywhere(manager: EntityManager, userId: string) {
    await manager
      .getRepository(Session)
      .update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private loginUrl() {
    return new URL('/admin/login', this.config.get('WEB_ORIGIN', { infer: true })).toString();
  }
}

function toSubjectView(subject: TrainerSubject): TrainerSubjectView {
  return {
    programId: subject.programId,
    levelCode: subject.levelCode,
    track: subject.internshipTrack,
    programName: subject.program?.name ?? null,
    code: subject.internshipTrack ?? subject.levelCode ?? subject.program?.code ?? null,
  };
}

function bySubject(a: TrainerSubjectView, b: TrainerSubjectView): number {
  // Programs first (by name), then internship areas in their usual order.
  if (a.track || b.track) {
    if (!a.track) return -1;
    if (!b.track) return 1;
    return INTERNSHIP_TRACKS.indexOf(a.track) - INTERNSHIP_TRACKS.indexOf(b.track);
  }
  return (
    (a.programName ?? '').localeCompare(b.programName ?? '') ||
    (a.code ?? '').localeCompare(b.code ?? '')
  );
}

/** "Frontend Development", "English & French A1–A2 (EN)", "Internship: ICT & Technology". */
function describe(subject: TrainerSubject): string {
  if (subject.internshipTrack) return TRACK_NAMES[subject.internshipTrack];
  const name = subject.program?.name ?? 'Program';
  return subject.levelCode ? `${name} (${subject.levelCode})` : name;
}
