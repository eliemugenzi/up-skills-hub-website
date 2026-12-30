import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type AssignmentSummary,
  type CreateTraineeInput,
  EnrolmentStatus,
  type EnrolmentView,
  ErrorCode,
  formatRwf,
  MemberKind,
  type TraineeActivity,
  TraineeAccountStatus,
  TraineeBulkAction,
  type TraineeBulkInput,
  type TraineeBulkResponse,
  type TraineeDetail,
  type TraineeImportResponse,
  type TraineeListQuery,
  type TraineeListResponse,
  TRAINEES_PAGE_SIZE,
  type TraineeSummary,
  traineeListQuerySchema,
  type UpdateTraineeInput,
  UserStatus,
  toInternationalPhone,
} from '@up-skills-hub/shared';
import {
  Brackets,
  DataSource,
  type EntityManager,
  In,
  IsNull,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { Session } from '../auth/session.entity';
import { MailerService } from '../mailer/mailer.service';
import { traineeAccountEmail, traineeNewPasswordEmail } from '../mailer/templates';
import { choiceLine, ProgramsService } from '../programs/programs.service';
import { Registration } from '../registrations/registration.entity';
import { choiceName, toChoiceView, toPaymentView } from '../registrations/registration.views';
import { User } from '../users/user.entity';
import { displayNameOf } from '../users/users.service';
import { Enrolment } from './enrolment.entity';
import {
  TrainerAssignmentsService,
  UNASSIGNED_CONDITION,
} from '../trainers/trainer-assignments.service';
import { idBasis, TraineeAccountsService } from './trainee-accounts.service';
import { TraineeProfile } from './trainee-profile.entity';
import { checkImport, type CheckedRow, parseCsv } from './trainees-import';

/** Most recent activity lines shown on an account. */
const ACTIVITY_LIMIT = 50;

function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function accountStatus(
  user: Pick<User, 'status' | 'mustChangePassword'>,
): TraineeAccountStatus {
  if (user.status === UserStatus.DEACTIVATED) return TraineeAccountStatus.DEACTIVATED;
  return user.mustChangePassword
    ? TraineeAccountStatus.MUST_CHANGE_PASSWORD
    : TraineeAccountStatus.ACTIVE;
}

const enrolmentName = (enrolment: Enrolment) =>
  enrolment.programOption?.label ?? enrolment.program?.name ?? '';

/** Postgres unique violation: two admins created the same email at once. */
const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505';

const emailTaken = () =>
  new ApiException(
    HttpStatus.CONFLICT,
    ErrorCode.EMAIL_TAKEN,
    'An account already uses this email.',
    [{ path: ['email'], message: 'An account already uses this email.' }],
  );

/**
 * Ad2 Trainees & Interns (FR-ADM-01): the Admin's view of trainee and intern
 * accounts. Every change is audited (FR-ADM-10); deactivating or resetting a
 * password signs the person out everywhere.
 */
@Injectable()
export class AdminTraineesService {
  private readonly logger = new Logger(AdminTraineesService.name);

  constructor(
    @InjectRepository(TraineeProfile) private readonly profiles: Repository<TraineeProfile>,
    @InjectRepository(Enrolment) private readonly enrolments: Repository<Enrolment>,
    @InjectRepository(Registration) private readonly registrations: Repository<Registration>,
    private readonly dataSource: DataSource,
    private readonly accounts: TraineeAccountsService,
    private readonly trainers: TrainerAssignmentsService,
    private readonly programs: ProgramsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(input: TraineeListQuery): Promise<TraineeListResponse> {
    const query = traineeListQuerySchema.parse(input);
    const builder = this.profiles
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .orderBy('profile.createdAt', 'DESC')
      .addOrderBy('profile.id', 'ASC')
      .skip((query.page - 1) * TRAINEES_PAGE_SIZE)
      .take(TRAINEES_PAGE_SIZE);

    if (query.kind) builder.andWhere('profile.kind = :kind', { kind: query.kind });
    if (query.status === TraineeAccountStatus.DEACTIVATED) {
      builder.andWhere('user.status = :status', { status: UserStatus.DEACTIVATED });
    } else if (query.status) {
      builder
        .andWhere('user.status <> :deactivated', { deactivated: UserStatus.DEACTIVATED })
        .andWhere('user.mustChangePassword = :must', {
          must: query.status === TraineeAccountStatus.MUST_CHANGE_PASSWORD,
        });
    }
    if (query.program) {
      builder.andWhere(
        `EXISTS (SELECT 1 FROM enrolments e JOIN programs p ON p.id = e.program_id
          WHERE e.trainee_profile_id = profile.id AND p.slug = :program)`,
        { program: query.program },
      );
    }
    if (query.trainer === 'UNASSIGNED') {
      builder
        .andWhere('user.status <> :deactivated', { deactivated: UserStatus.DEACTIVATED })
        .andWhere(UNASSIGNED_CONDITION.replaceAll('tp.id', 'profile.id'));
    } else if (query.trainer) {
      builder.andWhere(
        `EXISTS (SELECT 1 FROM enrolments te JOIN trainer_assignments tta ON tta.enrolment_id = te.id
          WHERE te.trainee_profile_id = profile.id AND te.status <> 'WITHDRAWN' AND tta.trainer_id = :trainer)`,
        { trainer: query.trainer },
      );
    }
    if (query.q) {
      const text = query.q;
      const q = likePattern(text);
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('profile.fullName ILIKE :q', { q })
            .orWhere('profile.memberId ILIKE :q', { q })
            .orWhere('profile.legacyMemberId ILIKE :q', { q })
            .orWhere('user.email ILIKE :q', { q })
            .orWhere("regexp_replace(coalesce(user.phone, ''), '[^0-9+]', '', 'g') ILIKE :digits", {
              digits: likePattern(text.replace(/[^0-9+]/g, '') || text),
            }),
        ),
      );
    }

    const [profiles, total] = await builder.getManyAndCount();
    const ids = profiles.map((profile) => profile.id);
    const [enrolments, trainers, unassignedCount] = await Promise.all([
      this.enrolmentsOf(ids),
      this.trainers.summariesOf(ids),
      this.trainers.unassignedCount(),
    ]);
    const activeCount = await this.profiles
      .createQueryBuilder('profile')
      .innerJoin('profile.user', 'user')
      .where('user.status <> :deactivated', { deactivated: UserStatus.DEACTIVATED })
      .getCount();

    return {
      trainees: profiles.map((profile) =>
        this.toSummary(profile, enrolments.get(profile.id) ?? [], trainers.get(profile.id) ?? []),
      ),
      total,
      page: query.page,
      pageSize: TRAINEES_PAGE_SIZE,
      activeCount,
      unassignedCount,
    };
  }

  async detail(id: string): Promise<TraineeDetail> {
    const profile = await this.profiles.findOne({ where: { id }, relations: { user: true } });
    if (!profile?.user) throw notFound();
    const enrolments = (await this.enrolmentsOf([id])).get(id) ?? [];
    const registrations = await this.registrations.find({
      where: { traineeProfileId: id },
      relations: { choices: { program: true, programOption: true }, payment: { recordedBy: true } },
      order: { createdAt: 'DESC' },
    });

    const assignments = await this.trainers.assignmentsOf(id);
    return {
      ...this.toSummary(
        profile,
        enrolments,
        assignments.map((assignment) => ({
          enrolmentId: assignment.enrolmentId,
          programId: assignment.programId,
          programName: assignment.programName,
          code: assignment.code,
          trainer: assignment.trainer,
        })),
      ),
      legacyMemberId: profile.legacyMemberId,
      enrolments: enrolments.map(toEnrolmentView),
      assignments,
      registrations: registrations.map((registration) => ({
        id: registration.id,
        status: registration.status,
        createdAt: registration.createdAt.toISOString(),
        choices: (registration.choices ?? [])
          .toSorted((a, b) => a.sortOrder - b.sortOrder)
          .map((choice) => choiceName(toChoiceView(choice))),
        payment: registration.payment ? toPaymentView(registration.payment) : null,
      })),
      activity: await this.activity(
        profile,
        registrations.map((registration) => registration.id),
      ),
    };
  }

  /** The "Manual" tab: someone who signed up in person or by phone. */
  async create(
    input: CreateTraineeInput,
    adminId: string,
  ): Promise<{ id: string; memberId: string }> {
    const choices = await this.programs.resolveChoices(input);
    const kind = input.academicInternship ? MemberKind.INTERN : MemberKind.TRAINEE;
    const password = generatePassword();
    const passwordHash = await hashPassword(password);

    const enrolChoices = choices.map((choice) => ({
      programId: choice.program.id,
      programOptionId: choice.option?.id ?? null,
      mode: choice.mode,
    }));
    const track = input.internshipTrack ?? null;
    const profile = await this.dataSource
      .transaction(async (manager) => {
        if (await this.accounts.findByEmail(manager, input.email)) throw emailTaken();
        const created = await this.accounts.create(
          manager,
          {
            fullName: input.fullName,
            email: input.email,
            phone: toInternationalPhone(input.phone),
            kind,
            idBasis: idBasis(kind, enrolChoices, track),
            program: choices[0] ? choiceLine(choices[0]).name : null,
          },
          passwordHash,
        );
        await this.accounts.enrol(manager, created.id, enrolChoices, null, track, {
          actorId: adminId,
        });
        await this.audit.record(
          {
            actorId: adminId,
            action: 'trainee.create',
            entity: 'trainee',
            entityId: created.id,
            metadata: { memberId: created.memberId, source: 'MANUAL' },
          },
          manager,
        );
        return created;
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? emailTaken() : error;
      });

    await this.trySend(
      input.email.trim().toLowerCase(),
      traineeAccountEmail(
        { fullName: profile.fullName, memberId: profile.memberId, kind, password },
        choices.map(choiceLine),
        this.loginUrl(),
      ),
    );
    return { id: profile.id, memberId: profile.memberId };
  }

  async update(id: string, input: UpdateTraineeInput, adminId: string): Promise<TraineeDetail> {
    await this.dataSource
      .transaction(async (manager) => {
        const profile = await this.lockedProfile(manager, id);
        const user = profile.user!;
        const email = input.email.trim().toLowerCase();
        const fields: string[] = [];
        if (email !== user.email) {
          const taken = await manager.getRepository(User).existsBy({ email });
          if (taken) throw emailTaken();
          fields.push('email');
        }
        if (input.phone !== user.phone) fields.push('phone');
        if (input.fullName !== profile.fullName) fields.push('name');
        if (!fields.length) return;

        await manager
          .getRepository(User)
          .update(user.id, { email, phone: toInternationalPhone(input.phone) });
        await manager
          .getRepository(TraineeProfile)
          .update(profile.id, { fullName: input.fullName });
        await this.audit.record(
          {
            actorId: adminId,
            action: 'trainee.update',
            entity: 'trainee',
            entityId: profile.id,
            metadata: { fields },
          },
          manager,
        );
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? emailTaken() : error;
      });
    return this.detail(id);
  }

  /** A new temporary password, emailed; the person is signed out and must choose their own. */
  async resetPassword(id: string, adminId: string): Promise<TraineeDetail> {
    const changed = await this.newPassword(id, adminId, 'trainee.reset_password');
    if (!changed) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.INVALID_STATUS,
        'Reactivate the account before resetting its password.',
      );
    }
    return this.detail(id);
  }

  async setActive(id: string, active: boolean, adminId: string): Promise<TraineeDetail> {
    await this.dataSource.transaction((manager) => this.changeActive(manager, id, active, adminId));
    return this.detail(id);
  }

  async bulk(input: TraineeBulkInput, adminId: string): Promise<TraineeBulkResponse> {
    let done = 0;
    for (const id of new Set(input.ids)) {
      let changed = false;
      try {
        if (input.action === TraineeBulkAction.RESEND_LOGIN) {
          changed = await this.newPassword(id, adminId, 'trainee.resend_login');
        } else {
          changed = await this.dataSource.transaction((manager) =>
            this.changeActive(manager, id, input.action === TraineeBulkAction.REACTIVATE, adminId),
          );
        }
      } catch (error) {
        if (!(error instanceof ApiException)) throw error;
      }
      if (changed) done += 1;
    }
    return { done, skipped: new Set(input.ids).size - done };
  }

  /** Marks a program completed, which is the trainee's badge for it. */
  async completeEnrolment(
    id: string,
    enrolmentId: string,
    completedOn: string | null,
    adminId: string,
  ): Promise<TraineeDetail> {
    await this.dataSource.transaction(async (manager) => {
      const enrolment = await manager
        .getRepository(Enrolment)
        .createQueryBuilder('enrolment')
        .innerJoinAndSelect('enrolment.program', 'program')
        .leftJoinAndSelect('enrolment.programOption', 'option')
        .where('enrolment.id = :enrolmentId AND enrolment.traineeProfileId = :id', {
          enrolmentId,
          id,
        })
        .setLock('pessimistic_write', undefined, ['enrolment'])
        .getOne();
      if (!enrolment) throw notFound('Program not found on this account.');
      if (enrolment.status === EnrolmentStatus.WITHDRAWN) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.INVALID_STATUS,
          'This program was withdrawn; it cannot be completed.',
        );
      }
      if (completedOn && completedOn > kigaliToday()) {
        throw new ApiException(
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_FAILED,
          'Check the date.',
          [{ path: ['completedOn'], message: 'The completion date cannot be in the future.' }],
        );
      }
      await manager.getRepository(Enrolment).update(enrolment.id, {
        status: completedOn ? EnrolmentStatus.COMPLETED : EnrolmentStatus.ACTIVE,
        completedOn,
      });
      await this.audit.record(
        {
          actorId: adminId,
          action: completedOn ? 'trainee.award_badge' : 'trainee.remove_badge',
          entity: 'trainee',
          entityId: id,
          metadata: { program: enrolmentName(enrolment), ...(completedOn ? { completedOn } : {}) },
        },
        manager,
      );
    });
    return this.detail(id);
  }

  /** Moves an intern along the internship journey, or clears the stage (null). */
  async setInternshipStage(
    id: string,
    enrolmentId: string,
    stage: number | null,
    adminId: string,
  ): Promise<TraineeDetail> {
    await this.dataSource.transaction(async (manager) => {
      const enrolment = await manager
        .getRepository(Enrolment)
        .createQueryBuilder('enrolment')
        .innerJoinAndSelect('enrolment.program', 'program')
        .where('enrolment.id = :enrolmentId AND enrolment.traineeProfileId = :id', {
          enrolmentId,
          id,
        })
        .setLock('pessimistic_write', undefined, ['enrolment'])
        .getOne();
      if (!enrolment) throw notFound('Program not found on this account.');
      if (enrolment.program?.kind !== 'INTERNSHIP') {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.INVALID_STATUS,
          'Only the internship has stages.',
        );
      }
      if (enrolment.stage === stage) return;
      await manager.getRepository(Enrolment).update(enrolment.id, { stage });
      await this.audit.record(
        {
          actorId: adminId,
          action: 'trainee.set_stage',
          entity: 'trainee',
          entityId: id,
          metadata: { stage },
        },
        manager,
      );
    });
    return this.detail(id);
  }

  /**
   * CSV import. Every row is checked first; accounts are created only when
   * the whole file is valid and `dryRun` is false, all in one transaction.
   */
  async import(file: Buffer, dryRun: boolean, adminId: string): Promise<TraineeImportResponse> {
    const table = parseCsv(file.toString('utf8'));
    const emails = table
      .slice(1)
      .flat()
      .map((cell) => cell.trim().toLowerCase())
      .filter((cell) => cell.includes('@'));
    const existing = emails.length
      ? await this.dataSource
          .getRepository(User)
          .find({ where: { email: In(emails) }, select: { email: true } })
      : [];
    const { programs, internship } = await this.programs.importablePrograms();
    const { rows, fileErrors } = checkImport(
      table,
      {
        programs: programs.map((program) => ({
          id: program.id,
          slug: program.slug,
          name: program.name,
          modes: program.modes,
          code: program.code,
        })),
        internshipOpen: internship !== null,
      },
      new Set(existing.map((user) => user.email!)),
    );
    const invalid = fileErrors.length > 0 || rows.some((row) => row.errors.length > 0);
    if (dryRun || invalid) {
      return {
        dryRun: true,
        rows: rows.map((row) => toImportRow(row, null)),
        fileErrors,
        created: 0,
      };
    }

    // Hash outside the transaction: it is the slow part.
    const prepared = await Promise.all(
      rows.map(async (row) => {
        const password = generatePassword();
        return { row, password, hash: await hashPassword(password) };
      }),
    );
    const byId = new Map(programs.map((program) => [program.id, program]));
    const created = await this.dataSource
      .transaction(async (manager) => {
        const accounts: {
          row: CheckedRow;
          password: string;
          memberId: string;
          fullName: string;
        }[] = [];
        for (const { row, password, hash } of prepared) {
          const profile = await this.accounts.create(
            manager,
            {
              fullName: row.fullName,
              email: row.email,
              phone: toInternationalPhone(row.phone),
              kind: row.kind!,
              idBasis: idBasis(
                row.kind!,
                row.programs.map(({ program }) => ({
                  programId: program.id,
                  programOptionId: null,
                })),
                row.internshipTrack,
              ),
              program:
                row.programs[0]?.program.name ??
                (row.kind === MemberKind.INTERN ? (internship?.name ?? null) : null),
            },
            hash,
          );
          await this.accounts.enrol(
            manager,
            profile.id,
            [
              ...row.programs.map(({ program, mode }) => ({
                programId: program.id,
                programOptionId: null,
                mode,
              })),
              ...(row.kind === MemberKind.INTERN && internship
                ? [{ programId: internship.id, programOptionId: null, mode: null }]
                : []),
            ],
            null,
            row.internshipTrack,
            { actorId: adminId },
          );
          await this.audit.record(
            {
              actorId: adminId,
              action: 'trainee.create',
              entity: 'trainee',
              entityId: profile.id,
              metadata: { memberId: profile.memberId, source: 'CSV' },
            },
            manager,
          );
          accounts.push({ row, password, memberId: profile.memberId, fullName: profile.fullName });
        }
        return accounts;
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? emailTaken() : error;
      });

    for (const account of created) {
      const program = (id: string) => byId.get(id)!;
      await this.trySend(
        account.row.email,
        traineeAccountEmail(
          {
            fullName: account.fullName,
            memberId: account.memberId,
            kind: account.row.kind!,
            password: account.password,
          },
          [
            ...account.row.programs.map(({ program: chosen, mode }) =>
              choiceLine({ program: program(chosen.id), option: null, mode }),
            ),
            ...(account.row.kind === MemberKind.INTERN && internship
              ? [choiceLine({ program: internship, option: null, mode: null })]
              : []),
          ],
          this.loginUrl(),
        ),
      );
    }
    return {
      dryRun: false,
      rows: created.map((account) => toImportRow(account.row, account.memberId)),
      fileErrors: [],
      created: created.length,
    };
  }

  // ---------------------------------------------------------------------------

  /** Sets a new temporary password and emails it. False when the account is deactivated. */
  private async newPassword(id: string, adminId: string, action: string): Promise<boolean> {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    const profile = await this.dataSource.transaction(async (manager) => {
      const locked = await this.lockedProfile(manager, id);
      if (locked.user!.status === UserStatus.DEACTIVATED) return null;
      await manager
        .getRepository(User)
        .update(locked.userId, { passwordHash, mustChangePassword: true });
      await this.signOutEverywhere(manager, locked.userId);
      await this.audit.record(
        { actorId: adminId, action, entity: 'trainee', entityId: locked.id },
        manager,
      );
      return locked;
    });
    if (!profile) return false;
    await this.trySend(
      profile.user!.email!,
      traineeNewPasswordEmail(
        { fullName: profile.fullName, memberId: profile.memberId, kind: profile.kind, password },
        this.loginUrl(),
      ),
    );
    return true;
  }

  /** True when the account changed. */
  private async changeActive(
    manager: EntityManager,
    id: string,
    active: boolean,
    adminId: string,
  ): Promise<boolean> {
    const profile = await this.lockedProfile(manager, id);
    const target = active ? UserStatus.ACTIVE : UserStatus.DEACTIVATED;
    if (profile.user!.status === target) return false;
    await manager.getRepository(User).update(profile.userId, { status: target });
    if (!active) await this.signOutEverywhere(manager, profile.userId);
    await this.audit.record(
      {
        actorId: adminId,
        action: active ? 'trainee.reactivate' : 'trainee.deactivate',
        entity: 'trainee',
        entityId: profile.id,
      },
      manager,
    );
    return true;
  }

  private async signOutEverywhere(manager: EntityManager, userId: string) {
    await manager
      .getRepository(Session)
      .update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private async lockedProfile(manager: EntityManager, id: string): Promise<TraineeProfile> {
    // Inner join, so both rows can be locked (FOR UPDATE refuses outer joins).
    const profile = await manager
      .getRepository(TraineeProfile)
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .where('profile.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
    if (!profile?.user) throw notFound();
    return profile;
  }

  private async enrolmentsOf(profileIds: string[]): Promise<Map<string, Enrolment[]>> {
    const map = new Map<string, Enrolment[]>();
    if (!profileIds.length) return map;
    const enrolments = await this.enrolments.find({
      where: { traineeProfileId: In(profileIds) },
      relations: { program: true, programOption: true },
      // Enrolments made together share one timestamp; then the catalogue order decides.
      order: { createdAt: 'ASC', program: { number: 'ASC' }, programOption: { sortOrder: 'ASC' } },
    });
    for (const enrolment of enrolments) {
      const list = map.get(enrolment.traineeProfileId) ?? [];
      list.push(enrolment);
      map.set(enrolment.traineeProfileId, list);
    }
    return map;
  }

  private toSummary(
    profile: TraineeProfile,
    enrolments: Enrolment[],
    trainers: AssignmentSummary[],
  ): TraineeSummary {
    const user = profile.user!;
    const programs = enrolments
      .filter((enrolment) => enrolment.status !== EnrolmentStatus.WITHDRAWN)
      .map(enrolmentName);
    return {
      id: profile.id,
      memberId: profile.memberId,
      kind: profile.kind,
      fullName: profile.fullName,
      email: user.email,
      phone: user.phone,
      status: accountStatus(user),
      programs: programs.length ? programs : profile.program ? [profile.program] : [],
      trainers,
      createdAt: profile.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    };
  }

  /** Audit lines about this person and their registrations, newest first, plus the last login. */
  private async activity(
    profile: TraineeProfile,
    registrationIds: string[],
  ): Promise<TraineeActivity[]> {
    const logs = await this.dataSource
      .getRepository(AuditLog)
      .createQueryBuilder('log')
      .where('(log.entity = :trainee AND log.entityId = :id)', {
        trainee: 'trainee',
        id: profile.id,
      })
      .orWhere(
        registrationIds.length
          ? '(log.entity = :registration AND log.entityId IN (:...registrationIds))'
          : 'FALSE',
        { registration: 'registration', registrationIds },
      )
      .orderBy('log.createdAt', 'DESC')
      .limit(ACTIVITY_LIMIT)
      .getMany();
    const actorIds = [
      ...new Set(logs.map((log) => log.actorId).filter((id): id is string => !!id)),
    ];
    const actors = actorIds.length
      ? await this.dataSource.getRepository(User).find({
          where: { id: In(actorIds) },
          relations: { traineeProfile: true, employerProfile: true },
        })
      : [];
    const names = new Map(actors.map((actor) => [actor.id, displayNameOf(actor)]));

    const lines: TraineeActivity[] = logs.map((log) => ({
      id: log.id,
      action: log.action,
      at: log.createdAt.toISOString(),
      actor: log.actorId ? (names.get(log.actorId) ?? null) : null,
      detail: activityDetail(log.metadata ?? {}),
    }));
    const lastLogin = profile.user?.lastLoginAt;
    if (lastLogin) {
      lines.push({
        id: 'last-login',
        action: 'auth.last_login',
        at: lastLogin.toISOString(),
        actor: null,
        detail: null,
      });
    }
    return lines.toSorted((a, b) => b.at.localeCompare(a.at)).slice(0, ACTIVITY_LIMIT);
  }

  private loginUrl() {
    return new URL('/login', this.config.get('WEB_ORIGIN', { infer: true })).toString();
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the data is saved.`);
    }
  }
}

function notFound(message = 'Trainee or intern not found.') {
  return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
}

function toEnrolmentView(enrolment: Enrolment): EnrolmentView {
  return {
    id: enrolment.id,
    programSlug: enrolment.program?.slug ?? '',
    programName: enrolment.program?.name ?? '',
    optionLabel: enrolment.programOption?.label ?? null,
    mode: enrolment.mode,
    status: enrolment.status,
    completedOn: enrolment.completedOn,
    internship: enrolment.program?.kind === 'INTERNSHIP',
    internshipTrack: enrolment.internshipTrack,
    stage: enrolment.stage,
    createdAt: enrolment.createdAt.toISOString(),
  };
}

function toImportRow(row: CheckedRow, memberId: string | null) {
  return {
    line: row.line,
    fullName: row.fullName,
    email: row.email,
    kind: row.kind,
    programs: row.programs.map(({ program }) => program.name),
    errors: row.errors,
    memberId,
  };
}

/** The short fact after an activity line: an ID, a program, an amount or a reason. */
export function activityDetail(metadata: Record<string, unknown>): string | null {
  if (typeof metadata.program === 'string') return metadata.program;
  if (typeof metadata.stage === 'number') return `Stage ${metadata.stage}`;
  if (typeof metadata.memberId === 'string') return metadata.memberId;
  if (typeof metadata.amount === 'number') return formatRwf(metadata.amount);
  if (typeof metadata.reason === 'string' && metadata.reason) return metadata.reason;
  return null;
}

/** Today's date in Kigali (UTC+2), YYYY-MM-DD. */
function kigaliToday(now = new Date()): string {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
