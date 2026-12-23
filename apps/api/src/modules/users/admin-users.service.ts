import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AdminUser,
  type AdminUserListResponse,
  AdminUserStatus,
  ErrorCode,
  type InviteAdminInput,
  LOGIN_LOCK_MINUTES,
  LOGIN_MAX_ATTEMPTS,
  Role,
  type SecuritySettings,
  type UpdateAdminAccountInput,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { generatePassword, hashPassword } from '../auth/crypto';
import { Session } from '../auth/session.entity';
import { MailerService } from '../mailer/mailer.service';
import { adminNewPasswordEmail } from '../mailer/templates';
import { createAdmin } from './create-admin';
import { User } from './user.entity';

/** Never signed in with the temporary password yet. */
export function adminUserStatus(user: Pick<User, 'status' | 'lastLoginAt'>): AdminUserStatus {
  if (user.status !== UserStatus.ACTIVE) return AdminUserStatus.DEACTIVATED;
  return user.lastLoginAt ? AdminUserStatus.ACTIVE : AdminUserStatus.INVITED;
}

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'This admin was not found.');
const notYourself = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);
const wrongStatus = (message: string) =>
  new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, message);
const emailNotSent = () =>
  new ApiException(
    HttpStatus.SERVICE_UNAVAILABLE,
    ErrorCode.EMAIL_NOT_SENT,
    'The email could not be sent, so nothing was changed. Please try again.',
  );

/**
 * AD11 Settings → Admin users (FR-ADM-10). One admin role; every change is
 * audited, and nobody can deactivate or reset themselves (they would lock
 * themselves out). Emails carrying a password are sent inside the
 * transaction: if sending fails, nothing changes and the admin can retry.
 */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(meId: string): Promise<AdminUserListResponse> {
    const users = await this.dataSource.getRepository(User).find({
      where: { role: Role.ADMIN },
      order: { createdAt: 'ASC' },
    });
    const order = { ACTIVE: 0, INVITED: 1, DEACTIVATED: 2 } as const;
    const views = users.map((user) => toAdminUser(user, meId));
    views.sort((a, b) => order[a.status] - order[b.status]);
    return { users: views };
  }

  async invite(meId: string, input: InviteAdminInput): Promise<AdminUser> {
    let result: Awaited<ReturnType<typeof createAdmin>>;
    try {
      result = await createAdmin(this.dataSource, (to, message) => this.mailer.send(to, message), {
        email: input.email,
        name: input.name,
        loginUrl: this.loginUrl(),
        actorId: meId,
      });
    } catch (cause) {
      this.logger.warn(`Invitation not sent: ${(cause as Error).message}`);
      throw emailNotSent();
    }
    if (result.status === 'EXISTS') {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.EMAIL_TAKEN,
        'An admin with this email already exists.',
      );
    }
    if (result.status === 'EMAIL_TAKEN') {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.EMAIL_TAKEN,
        'This email is used by a trainee, intern or employer account. Use another email.',
      );
    }
    return this.view(result.userId, meId);
  }

  /** A new temporary password, emailed; the old one stops working at once. */
  async resendLogin(meId: string, id: string): Promise<AdminUser> {
    if (id === meId) {
      throw notYourself('To change your own password, use My account.');
    }
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    try {
      await this.dataSource.transaction(async (manager) => {
        const user = await this.locked(manager, id);
        if (user.status !== UserStatus.ACTIVE) {
          throw wrongStatus('Reactivate this admin before sending new login details.');
        }
        await manager.getRepository(User).update(id, { passwordHash, mustChangePassword: true });
        await this.signOutEverywhere(manager, id);
        await this.record(manager, meId, 'admin.resend_login', id);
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
    return this.view(id, meId);
  }

  async deactivate(meId: string, id: string): Promise<AdminUser> {
    if (id === meId) {
      throw notYourself('You cannot deactivate your own account. Ask another admin.');
    }
    await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, id);
      if (user.status !== UserStatus.ACTIVE) {
        throw wrongStatus('This admin is already deactivated.');
      }
      await manager.getRepository(User).update(id, { status: UserStatus.DEACTIVATED });
      await this.signOutEverywhere(manager, id);
      await this.record(manager, meId, 'admin.deactivate', id);
    });
    return this.view(id, meId);
  }

  async reactivate(meId: string, id: string): Promise<AdminUser> {
    await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, id);
      if (user.status !== UserStatus.DEACTIVATED) {
        throw wrongStatus('This admin is already active.');
      }
      await manager.getRepository(User).update(id, { status: UserStatus.ACTIVE });
      await this.record(manager, meId, 'admin.reactivate', id);
    });
    return this.view(id, meId);
  }

  /** My account: your own name. */
  async updateAccount(meId: string, input: UpdateAdminAccountInput): Promise<AdminUser> {
    await this.dataSource.transaction(async (manager) => {
      const user = await this.locked(manager, meId);
      if (user.name === input.name) return;
      await manager.getRepository(User).update(meId, { name: input.name });
      await this.record(manager, meId, 'admin.update_account', meId, {
        from: user.name,
        to: input.name,
      });
    });
    return this.view(meId, meId);
  }

  /** What the Security tab shows: the API's own settings, read-only (AD11). */
  security(): SecuritySettings {
    return {
      adminLoginCode: this.config.get('ADMIN_LOGIN_CODE', { infer: true }) === 'ON',
      idleMinutes: this.config.get('SESSION_IDLE_MINUTES', { infer: true }),
      rememberDays: this.config.get('SESSION_REMEMBER_DAYS', { infer: true }),
      lockAfterAttempts: LOGIN_MAX_ATTEMPTS,
      lockMinutes: LOGIN_LOCK_MINUTES,
    };
  }

  // ---------------------------------------------------------------------------

  private async view(id: string, meId: string): Promise<AdminUser> {
    const user = await this.dataSource.getRepository(User).findOneBy({ id, role: Role.ADMIN });
    if (!user) throw notFound();
    return toAdminUser(user, meId);
  }

  private async locked(manager: EntityManager, id: string): Promise<User> {
    const user = await manager
      .getRepository(User)
      .createQueryBuilder('user')
      .setLock('pessimistic_write')
      .where('user.id = :id AND user.role = :role', { id, role: Role.ADMIN })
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

function toAdminUser(user: User, meId: string): AdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? '',
    status: adminUserStatus(user),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    isYou: user.id === meId,
  };
}
