import { HttpStatus, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ADMIN_CODE_MINUTES,
  type AdminChallengeResponse,
  AdminLoginStep,
  type ChangePasswordInput,
  type EmployerLoginInput,
  ErrorCode,
  type ForgotPasswordInput,
  maskEmail,
  PASSWORD_RESET_MINUTES,
  type ResetTokenStatus,
  Role,
  type SessionUser,
  type TraineeLoginInput,
  UserStatus,
} from '@up-skills-hub/shared';
import { IsNull, Repository } from 'typeorm';
import { type AuthUser } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { MailerService } from '../mailer/mailer.service';
import { adminCodeEmail, passwordResetEmail } from '../mailer/templates';
import { type User } from '../users/user.entity';
import { toSessionUser, UsersService } from '../users/users.service';
import { AdminLoginChallenge } from './admin-login-challenge.entity';
import { hashPassword, numericCode, randomToken, sameHash, sha256, verifyPassword } from './crypto';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { SessionsService } from './sessions.service';

/** The tokens to put in cookies after a successful login or refresh. */
export interface IssuedSession {
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  /** Undefined: a browser-session cookie (no "Remember me"). */
  refreshMaxAgeSeconds: number | undefined;
}

/** Failed-login counter key, e.g. "EMPLOYER:hr@imena.rw" (FR-AUTH-07). */
const attemptKey = (role: Role, identifier: string) => `${role}:${identifier}`;

/** At most this many wrong codes per emailed admin code. */
const MAX_CODE_ATTEMPTS = 5;

const BAD_ID_MESSAGE = 'Trainee or Intern ID or password is incorrect.';
const BAD_EMAIL_MESSAGE = 'Email or password is incorrect.';

/**
 * SRD §5 authentication: logins for the three roles, the emailed admin code,
 * sessions, first-login password change and password reset.
 */
@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly attempts: LoginAttemptsService,
    private readonly jwt: JwtService,
    private readonly mailer: MailerService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectRepository(AdminLoginChallenge)
    private readonly challenges: Repository<AdminLoginChallenge>,
  ) {}

  // ------------------------------------------------------------ Logins

  /** FR-AUTH-01, FR-AUTH-07. Called by the trainee-local strategy. */
  async validateTrainee({ memberId, password }: Pick<TraineeLoginInput, 'memberId' | 'password'>) {
    const typedKey = attemptKey(Role.TRAINEE, memberId);
    await this.attempts.assertNotLocked(typedKey);
    const user = await this.users.findByMemberId(memberId);
    // FR-ID-05: the old ID is an alias, so failures count against the
    // account's current ID whichever one was typed (one lock per account).
    const current = user?.traineeProfile?.memberId;
    const key = current ? attemptKey(Role.TRAINEE, current) : typedKey;
    if (key !== typedKey) await this.attempts.assertNotLocked(key);
    return this.checkPassword(user, password, key, BAD_ID_MESSAGE);
  }

  /** FR-AUTH-04, FR-AUTH-07. Called by the employer-local strategy. */
  async validateEmployer({ email, password }: Pick<EmployerLoginInput, 'email' | 'password'>) {
    const key = attemptKey(Role.EMPLOYER, email);
    await this.attempts.assertNotLocked(key);
    const user = await this.users.findByEmail(Role.EMPLOYER, email);
    return this.checkPassword(user, password, key, BAD_EMAIL_MESSAGE);
  }

  /** FR-AUTH-09 step 1. Called by the admin-local strategy. */
  async validateAdmin(email: string, password: string) {
    const key = attemptKey(Role.ADMIN, email);
    await this.attempts.assertNotLocked(key);
    // Admins and trainers share the staff login (SRD 5.2).
    const user = await this.users.findStaffByEmail(email);
    return this.checkPassword(user, password, key, BAD_EMAIL_MESSAGE);
  }

  /** True unless ADMIN_LOGIN_CODE=OFF switched the emailed staff code off. */
  get adminLoginCodeRequired(): boolean {
    return this.config.get('ADMIN_LOGIN_CODE', { infer: true }) !== 'OFF';
  }

  onModuleInit(): void {
    if (!this.adminLoginCodeRequired) {
      this.logger.warn(
        'ADMIN_LOGIN_CODE=OFF: staff sign in with email and password only, without the ' +
          'emailed code (FR-AUTH-09). Turn it back on as soon as email reaches admins.',
      );
    }
  }

  /**
   * FR-AUTH-09 step 1, after the password matched: email a code, or sign the
   * admin straight in when ADMIN_LOGIN_CODE=OFF.
   */
  async startAdminLogin(
    admin: User,
  ): Promise<
    | { step: typeof AdminLoginStep.CODE_SENT; challenge: AdminChallengeResponse }
    | { step: typeof AdminLoginStep.SIGNED_IN; session: IssuedSession }
  > {
    if (!this.adminLoginCodeRequired) {
      return { step: AdminLoginStep.SIGNED_IN, session: await this.completeAdminLogin(admin) };
    }
    return { step: AdminLoginStep.CODE_SENT, challenge: await this.startAdminChallenge(admin) };
  }

  /** Emails a 6-digit code for step 2. */
  private async startAdminChallenge(admin: User): Promise<AdminChallengeResponse> {
    const code = numericCode();
    const challenge = await this.challenges.save(
      this.challenges.create({
        userId: admin.id,
        codeHash: sha256(code),
        expiresAt: new Date(Date.now() + ADMIN_CODE_MINUTES * 60_000),
        failedAttempts: 0,
        usedAt: null,
      }),
    );
    // admin.email is required for admins.
    await this.mailer.send(admin.email!, adminCodeEmail(code));
    return {
      challengeId: challenge.id,
      maskedEmail: maskEmail(admin.email!),
      expiresInMinutes: ADMIN_CODE_MINUTES,
    };
  }

  /** FR-AUTH-09 step 2: check the code and sign the admin in. */
  async verifyAdminChallenge(challengeId: string, code: string): Promise<IssuedSession> {
    const now = new Date();
    const challenge = await this.challenges.findOneBy({ id: challengeId });
    const expired = new ApiException(
      HttpStatus.UNAUTHORIZED,
      ErrorCode.TOKEN_EXPIRED,
      'This code has expired. Log in again to get a new one.',
    );
    if (!challenge || challenge.usedAt || challenge.expiresAt <= now) throw expired;
    if (challenge.failedAttempts >= MAX_CODE_ATTEMPTS) throw expired;

    if (!sameHash(challenge.codeHash, sha256(code))) {
      await this.challenges.increment({ id: challenge.id }, 'failedAttempts', 1);
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CODE,
        'That code is not right. Check the latest email and try again.',
      );
    }
    // Mark used only if still unused, so the same code cannot sign in twice.
    const claimed = await this.challenges.update(
      { id: challenge.id, usedAt: IsNull() },
      { usedAt: now },
    );
    if (!claimed.affected) throw expired;

    const admin = await this.users.findById(challenge.userId);
    if (!admin || admin.status !== UserStatus.ACTIVE) throw expired;
    return this.completeAdminLogin(admin);
  }

  /** Records the staff login in the audit log and opens the session. */
  private async completeAdminLogin(admin: User): Promise<IssuedSession> {
    await this.audit.record({
      actorId: admin.id,
      action: 'auth.admin_login',
      entity: 'user',
      entityId: admin.id,
      metadata: this.adminLoginCodeRequired ? undefined : { withoutCode: true },
    });
    // Staff sessions never use "Remember me".
    return this.issueSession(admin, false);
  }

  // ------------------------------------------------------------ Sessions

  async issueSession(user: User, remember: boolean): Promise<IssuedSession> {
    const { session, token } = await this.sessions.create(user.id, remember);
    await this.users.markLoggedIn(user.id);
    return {
      user: toSessionUser(user),
      accessToken: await this.signAccessToken(user, session.id),
      refreshToken: token,
      refreshMaxAgeSeconds: this.sessions.cookieMaxAgeSeconds(remember),
    };
  }

  /** Swaps a refresh token for a new pair (and fresh claims, e.g. after deactivation). */
  async refresh(refreshToken: string): Promise<IssuedSession> {
    const { session, token } = await this.sessions.rotate(refreshToken);
    const user = await this.users.findById(session.userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      await this.sessions.revokeByToken(token);
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Please log in.');
    }
    return {
      user: toSessionUser(user),
      accessToken: await this.signAccessToken(user, session.id),
      refreshToken: token,
      refreshMaxAgeSeconds: this.sessions.cookieMaxAgeSeconds(session.remember),
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.revokeByToken(refreshToken);
  }

  async me(auth: AuthUser): Promise<SessionUser> {
    const user = await this.users.findById(auth.id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Please log in.');
    }
    return toSessionUser(user);
  }

  // ------------------------------------------------------------ Passwords

  /**
   * FR-AUTH-03: sets the user's own password (first login, or later from
   * settings). Other sessions are signed out; this one gets a new access
   * token without the "must change password" claim.
   */
  async setPassword(
    auth: AuthUser,
    newPassword: string,
  ): Promise<{ user: SessionUser; accessToken: string }> {
    const user = await this.users.findById(auth.id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Please log in.');
    }
    // Only for a system-generated password. Anyone else must prove it is them
    // with the current password (changePassword), so an unattended signed-in
    // browser is not enough to take the account over.
    if (!user.mustChangePassword) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT,
        'Your password is already set. To change it, enter your current password.',
      );
    }
    return this.applyNewPassword(auth, user, newPassword);
  }

  /**
   * Changing your password while signed in (AD11 My account): checks the
   * current one, keeps this session and signs out every other one.
   */
  async changePassword(
    auth: AuthUser,
    input: ChangePasswordInput,
  ): Promise<{ user: SessionUser; accessToken: string }> {
    const user = await this.users.findById(auth.id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Please log in.');
    }
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.INVALID_CREDENTIALS,
        'Your current password is not correct.',
      );
    }
    const result = await this.applyNewPassword(auth, user, input.newPassword);
    if (isStaffRole(user.role)) {
      // FR-ADM-10: a staff password change is an admin action.
      await this.audit.record({
        actorId: user.id,
        action: 'auth.admin_password_change',
        entity: 'user',
        entityId: user.id,
      });
    }
    return result;
  }

  private async applyNewPassword(auth: AuthUser, user: User, newPassword: string) {
    await this.users.setPassword(user.id, await hashPassword(newPassword), false);
    await this.sessions.revokeAllForUser(user.id, auth.sessionId);
    user.mustChangePassword = false;
    return {
      user: toSessionUser(user),
      accessToken: await this.signAccessToken(user, auth.sessionId),
    };
  }

  /**
   * FR-AUTH-06: emails a 60-minute reset link when an active account matches
   * (trainees by ID; employers and staff by email). Staff still need the
   * emailed sign-in code after resetting (FR-AUTH-09).
   * Always resolves the same way, so the answer never reveals whether an
   * account exists.
   */
  async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    const user =
      input.as === Role.TRAINEE
        ? await this.users.findByMemberId(input.identifier)
        : input.as === Role.ADMIN
          ? await this.users.findStaffByEmail(input.identifier)
          : await this.users.findByEmail(input.as, input.identifier);
    if (!user?.email || user.status !== UserStatus.ACTIVE) return;

    const token = randomToken();
    await this.resetTokens.update({ userId: user.id, usedAt: IsNull() }, { usedAt: new Date() });
    await this.resetTokens.insert({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_MINUTES * 60_000),
      usedAt: null,
    });
    const url = new URL('/reset-password', this.config.get('WEB_ORIGIN', { infer: true }));
    url.searchParams.set('token', token);
    // Only tells the page where "Log in" leads afterwards; the token decides the account.
    if (isStaffRole(user.role)) url.searchParams.set('for', 'staff');
    const name =
      user.traineeProfile?.fullName ?? user.employerProfile?.contactPerson ?? user.name ?? 'there';
    try {
      await this.mailer.send(user.email, passwordResetEmail(name, url.toString()));
    } catch {
      // Logged by the mailer. The visitor still gets the neutral answer.
      this.logger.warn(`Reset email for user ${user.id} was not sent`);
    }
  }

  async checkResetToken(token: string): Promise<ResetTokenStatus> {
    const row = await this.resetTokens.findOneBy({ tokenHash: sha256(token) });
    if (!row || row.usedAt) return { status: 'INVALID' };
    return { status: row.expiresAt <= new Date() ? 'EXPIRED' : 'VALID' };
  }

  /** FR-AUTH-06: sets the new password, signs out every session and clears any lock. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const now = new Date();
    const row = await this.resetTokens.findOneBy({ tokenHash: sha256(token) });
    if (!row || row.usedAt) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.TOKEN_INVALID,
        'This link is not valid.',
      );
    }
    if (row.expiresAt <= now) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.TOKEN_EXPIRED,
        'This link has expired.',
      );
    }
    const claimed = await this.resetTokens.update(
      { id: row.id, usedAt: IsNull() },
      { usedAt: now },
    );
    if (!claimed.affected) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.TOKEN_INVALID,
        'This link is not valid.',
      );
    }
    const user = await this.users.findById(row.userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.TOKEN_INVALID,
        'This link is not valid.',
      );
    }
    await this.users.setPassword(user.id, await hashPassword(newPassword), false);
    await this.sessions.revokeAllForUser(user.id);
    await this.attempts.clear(...this.identifiersOf(user));
    // FR-ADM-10: a staff password change is an admin action.
    if (isStaffRole(user.role)) {
      await this.audit.record({
        actorId: user.id,
        action: 'auth.admin_password_reset',
        entity: 'user',
        entityId: user.id,
      });
    }
  }

  // ------------------------------------------------------------ Helpers

  private async checkPassword(
    user: User | null,
    password: string,
    key: string,
    message: string,
  ): Promise<User> {
    const ok = await verifyPassword(user?.passwordHash ?? null, password);
    if (!ok || !user) return this.attempts.fail(key, message);
    await this.attempts.clear(key);

    // Only reveal the account's state once the password was right.
    if (user.status === UserStatus.PENDING) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_PENDING,
        'Your employer request is still under review.',
      );
    }
    if (user.status === UserStatus.DEACTIVATED) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.ACCOUNT_DEACTIVATED,
        'This account has been deactivated. Contact Up Skills Hub for help.',
      );
    }
    return user;
  }

  private identifiersOf(user: User): string[] {
    const keys: string[] = [];
    if (user.traineeProfile) keys.push(attemptKey(Role.TRAINEE, user.traineeProfile.memberId));
    // Staff attempts are counted under one key whatever their role (see validateAdmin).
    if (user.email)
      keys.push(attemptKey(isStaffRole(user.role) ? Role.ADMIN : user.role, user.email));
    return keys;
  }

  private signAccessToken(user: User, sessionId: string): Promise<string> {
    return this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      sid: sessionId,
      pwd: user.mustChangePassword,
    });
  }
}

/** Admins and trainers: staff who sign in at /admin/login with the emailed code. */
export function isStaffRole(role: Role): boolean {
  return role === Role.ADMIN || role === Role.TRAINER;
}
