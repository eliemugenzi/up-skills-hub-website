import { Role, UserStatus } from '@up-skills-hub/shared';
import { type DataSource } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { generatePassword, hashPassword } from '../auth/crypto';
import { adminAccountEmail, type EmailMessage } from '../mailer/templates';
import { User } from './user.entity';

export type CreateAdminResult =
  | { status: 'CREATED'; userId: string }
  /** An admin with this email already exists: nothing changed. */
  | { status: 'EXISTS' }
  /** A trainee or employer already uses this email: nothing changed. */
  | { status: 'EMAIL_TAKEN'; role: Role };

/**
 * Creates an admin account (the first one on a new deployment, where the
 * development seed cannot run). The password is generated, emailed to the
 * new admin and must be changed at first login; it is never printed. If the
 * email cannot be sent, nothing is saved, so the command can simply be run
 * again. Safe to repeat: an existing admin is left alone.
 */
export async function createAdmin(
  db: DataSource,
  send: (to: string, message: EmailMessage) => Promise<void>,
  input: {
    email: string;
    loginUrl: string;
    /** AD11 invitations give a name; the command line and bootstrap may not. */
    name?: string | null;
    /** The admin who sent the invitation; null from the command line. */
    actorId?: string | null;
  },
): Promise<CreateAdminResult> {
  const email = input.email.trim().toLowerCase();
  return db.transaction(async (manager) => {
    const users = manager.getRepository(User);
    const existing = await users.findOneBy({ email });
    if (existing) {
      return existing.role === Role.ADMIN
        ? { status: 'EXISTS' as const }
        : { status: 'EMAIL_TAKEN' as const, role: existing.role };
    }

    const password = generatePassword();
    const user = await users.save(
      users.create({
        role: Role.ADMIN,
        email,
        phone: null,
        name: input.name ?? null,
        passwordHash: await hashPassword(password),
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
      }),
    );
    const log = new AuditLog();
    log.actorId = input.actorId ?? null;
    log.action = 'admin.create';
    log.entity = 'User';
    log.entityId = user.id;
    log.metadata = { via: input.actorId ? 'invitation' : 'command line' };
    await manager.getRepository(AuditLog).save(log);

    // Sent inside the transaction: if the email fails, the account is rolled back.
    await send(email, adminAccountEmail(password, input.loginUrl, input.name ?? null));
    return { status: 'CREATED' as const, userId: user.id };
  });
}
