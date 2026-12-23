import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type EmployerDetail,
  type EmployerListQuery,
  type EmployerListResponse,
  type EmployerSummary,
  EMPLOYERS_PAGE_SIZE,
  EmployerAccountStatus,
  employerAccountStatus,
  employerListQuerySchema,
  ErrorCode,
  Role,
  type TraineeActivity,
  UserStatus,
} from '@up-skills-hub/shared';
import { Brackets, DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { Session } from '../auth/session.entity';
import { MailerService } from '../mailer/mailer.service';
import {
  employerApprovedEmail,
  employerNewPasswordEmail,
  employerRejectedEmail,
} from '../mailer/templates';
import { activityDetail } from '../trainees/admin-trainees.service';
import { User } from '../users/user.entity';
import { displayNameOf } from '../users/users.service';
import { EmployerProfile } from './employer-profile.entity';

/** Most recent activity lines shown on an employer. */
const ACTIVITY_LIMIT = 50;

/** The account status each review tab lists. */
const USER_STATUS_OF: Record<EmployerAccountStatus, UserStatus> = {
  PENDING: UserStatus.PENDING,
  APPROVED: UserStatus.ACTIVE,
  REJECTED: UserStatus.REJECTED,
  DEACTIVATED: UserStatus.DEACTIVATED,
};

function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Employer not found.');

const wrongStatus = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, message);

/**
 * AD3 Employer approvals (FR-ADM-02). Requests from the public sign-up form
 * (FR-AUTH-05) wait as PENDING. Approving activates the account and emails a
 * temporary password (FR-AUTH-04); rejecting needs a reason, which is emailed.
 * Approved employers can be deactivated (signed out everywhere) and
 * reactivated. Every action is audited (FR-ADM-10).
 */
@Injectable()
export class AdminEmployersService {
  private readonly logger = new Logger(AdminEmployersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(input: EmployerListQuery): Promise<EmployerListResponse> {
    const query = employerListQuerySchema.parse(input);
    const builder = this.dataSource
      .getRepository(EmployerProfile)
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .where('user.status = :status', { status: USER_STATUS_OF[query.status] })
      // Oldest request first while waiting; most recent first once decided.
      .orderBy(
        query.status === EmployerAccountStatus.PENDING ? 'profile.createdAt' : 'profile.updatedAt',
        query.status === EmployerAccountStatus.PENDING ? 'ASC' : 'DESC',
      )
      .addOrderBy('profile.id', 'ASC')
      .skip((query.page - 1) * EMPLOYERS_PAGE_SIZE)
      .take(EMPLOYERS_PAGE_SIZE);
    if (query.q) {
      const q = likePattern(query.q);
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('profile.name ILIKE :q', { q })
            .orWhere('profile.contactPerson ILIKE :q', { q })
            .orWhere('user.email ILIKE :q', { q }),
        ),
      );
    }
    const [profiles, total] = await builder.getManyAndCount();
    const approvers = await this.namesOf(profiles.map((profile) => profile.approvedBy));
    return {
      employers: profiles.map((profile) => this.toSummary(profile, approvers)),
      total,
      page: query.page,
      pageSize: EMPLOYERS_PAGE_SIZE,
      counts: await this.counts(),
    };
  }

  async detail(id: string): Promise<EmployerDetail> {
    const profile = await this.dataSource
      .getRepository(EmployerProfile)
      .findOne({ where: { id }, relations: { user: true } });
    if (!profile?.user) throw notFound();
    const approvers = await this.namesOf([profile.approvedBy]);
    return { ...this.toSummary(profile, approvers), activity: await this.activity(profile) };
  }

  /** FR-ADM-02, FR-AUTH-04: activates the account and emails a temporary password. */
  async approve(id: string, adminId: string): Promise<EmployerDetail> {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    const profile = await this.dataSource.transaction(async (manager) => {
      const locked = await this.locked(manager, id);
      const status = locked.user!.status;
      if (status !== UserStatus.PENDING && status !== UserStatus.REJECTED) {
        throw wrongStatus('This employer has already been approved.');
      }
      await manager.getRepository(User).update(locked.userId, {
        status: UserStatus.ACTIVE,
        passwordHash,
        mustChangePassword: true,
      });
      await manager.getRepository(EmployerProfile).update(locked.id, {
        approvedBy: adminId,
        approvedAt: new Date(),
        rejectedBy: null,
        rejectedAt: null,
        rejectionReason: null,
      });
      await this.record(manager, adminId, 'employer.approve', locked.id);
      return locked;
    });
    await this.trySend(
      profile.user!.email!,
      employerApprovedEmail(
        {
          contactPerson: profile.contactPerson,
          company: profile.name,
          email: profile.user!.email!,
          password,
        },
        this.webUrl('/login?as=employer'),
      ),
    );
    return this.detail(id);
  }

  /** FR-ADM-02: turns a pending request down; the reason is emailed to the applicant. */
  async reject(id: string, reason: string, adminId: string): Promise<EmployerDetail> {
    const profile = await this.dataSource.transaction(async (manager) => {
      const locked = await this.locked(manager, id);
      if (locked.user!.status !== UserStatus.PENDING) {
        throw wrongStatus('Only a pending request can be rejected.');
      }
      await manager.getRepository(User).update(locked.userId, { status: UserStatus.REJECTED });
      await manager.getRepository(EmployerProfile).update(locked.id, {
        rejectedBy: adminId,
        rejectedAt: new Date(),
        rejectionReason: reason,
      });
      await this.record(manager, adminId, 'employer.reject', locked.id, { reason });
      return locked;
    });
    await this.trySend(
      profile.user!.email!,
      employerRejectedEmail(profile.contactPerson, profile.name, reason, this.webUrl('/contact')),
    );
    return this.detail(id);
  }

  /** The employer can no longer log in; every session ends at once. */
  async deactivate(id: string, adminId: string): Promise<EmployerDetail> {
    await this.dataSource.transaction(async (manager) => {
      const locked = await this.locked(manager, id);
      if (locked.user!.status !== UserStatus.ACTIVE) {
        throw wrongStatus('Only an approved employer can be deactivated.');
      }
      await manager.getRepository(User).update(locked.userId, { status: UserStatus.DEACTIVATED });
      await this.signOutEverywhere(manager, locked.userId);
      await this.record(manager, adminId, 'employer.deactivate', locked.id);
    });
    return this.detail(id);
  }

  async reactivate(id: string, adminId: string): Promise<EmployerDetail> {
    await this.dataSource.transaction(async (manager) => {
      const locked = await this.locked(manager, id);
      if (locked.user!.status !== UserStatus.DEACTIVATED) {
        throw wrongStatus('Only a deactivated employer can be reactivated.');
      }
      await manager.getRepository(User).update(locked.userId, { status: UserStatus.ACTIVE });
      await this.record(manager, adminId, 'employer.reactivate', locked.id);
    });
    return this.detail(id);
  }

  /** "Resend login details": a new temporary password, emailed; old sessions end. */
  async resendLogin(id: string, adminId: string): Promise<EmployerDetail> {
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    const profile = await this.dataSource.transaction(async (manager) => {
      const locked = await this.locked(manager, id);
      if (locked.user!.status !== UserStatus.ACTIVE) {
        throw wrongStatus('Login details can only be sent to an approved employer.');
      }
      await manager
        .getRepository(User)
        .update(locked.userId, { passwordHash, mustChangePassword: true });
      await this.signOutEverywhere(manager, locked.userId);
      await this.record(manager, adminId, 'employer.resend_login', locked.id);
      return locked;
    });
    await this.trySend(
      profile.user!.email!,
      employerNewPasswordEmail(
        { contactPerson: profile.contactPerson, email: profile.user!.email!, password },
        this.webUrl('/login?as=employer'),
      ),
    );
    return this.detail(id);
  }

  // ---------------------------------------------------------------------------

  private async counts(): Promise<EmployerListResponse['counts']> {
    const rows = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .select('user.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('user.role = :role', { role: Role.EMPLOYER })
      .groupBy('user.status')
      .getRawMany<{ status: UserStatus; count: string }>();
    const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0, DEACTIVATED: 0 };
    for (const row of rows) counts[employerAccountStatus(row.status)] += Number(row.count);
    return counts;
  }

  private toSummary(profile: EmployerProfile, names: Map<string, string>): EmployerSummary {
    const user = profile.user!;
    return {
      id: profile.id,
      name: profile.name,
      type: profile.type,
      contactPerson: profile.contactPerson,
      email: user.email,
      phone: user.phone,
      tin: profile.tin,
      website: profile.website,
      description: profile.description,
      status: employerAccountStatus(user.status),
      requestedAt: profile.createdAt.toISOString(),
      approvedAt: profile.approvedAt?.toISOString() ?? null,
      approvedBy: profile.approvedBy ? (names.get(profile.approvedBy) ?? null) : null,
      rejectedAt: profile.rejectedAt?.toISOString() ?? null,
      rejectionReason: profile.rejectionReason,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    };
  }

  /** Display names of admins, by user id. */
  private async namesOf(ids: (string | null)[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.dataSource.getRepository(User).find({
      where: { id: In(unique) },
      relations: { traineeProfile: true, employerProfile: true },
    });
    return new Map(users.map((user) => [user.id, displayNameOf(user)]));
  }

  /** Audit lines about this employer, newest first, plus the request and last login. */
  private async activity(profile: EmployerProfile): Promise<TraineeActivity[]> {
    const logs = await this.dataSource.getRepository(AuditLog).find({
      where: { entity: 'employer', entityId: profile.id },
      order: { createdAt: 'DESC' },
      take: ACTIVITY_LIMIT,
    });
    const names = await this.namesOf(logs.map((log) => log.actorId));
    const lines: TraineeActivity[] = logs.map((log) => ({
      id: log.id,
      action: log.action,
      at: log.createdAt.toISOString(),
      actor: log.actorId ? (names.get(log.actorId) ?? null) : null,
      detail: activityDetail(log.metadata ?? {}),
    }));
    lines.push({
      id: 'requested',
      action: 'employer.request',
      at: profile.createdAt.toISOString(),
      actor: profile.contactPerson,
      detail: null,
    });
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

  private async locked(manager: EntityManager, id: string): Promise<EmployerProfile> {
    // Inner join, so both rows can be locked (FOR UPDATE refuses outer joins).
    const profile = await manager
      .getRepository(EmployerProfile)
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .where('profile.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
    if (!profile?.user) throw notFound();
    return profile;
  }

  private async record(
    manager: EntityManager,
    adminId: string,
    action: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.audit.record(
      { actorId: adminId, action, entity: 'employer', entityId, metadata },
      manager,
    );
  }

  private async signOutEverywhere(manager: EntityManager, userId: string) {
    await manager
      .getRepository(Session)
      .update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private webUrl(path: string) {
    return new URL(path, this.config.get('WEB_ORIGIN', { infer: true })).toString();
  }

  private async trySend(to: string, message: Parameters<MailerService['send']>[1]) {
    try {
      await this.mailer.send(to, message);
    } catch {
      this.logger.warn(`Email "${message.subject}" was not sent; the change is saved.`);
    }
  }
}
