import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Role } from '@up-skills-hub/shared';
import { type Env, validateEnv } from '../config/env';
import { MailerModule } from '../modules/mailer/mailer.module';
import { MailerService } from '../modules/mailer/mailer.service';
import { createAdmin } from '../modules/users/create-admin';
import dataSource from './data-source';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    MailerModule,
  ],
})
class CreateAdminModule {}

/**
 * Creates an admin account and emails its temporary password, in any
 * environment, production included:
 *
 *   pnpm --filter api db:create-admin someone@upskillshub.rw
 *
 * Without an argument it uses BOOTSTRAP_ADMIN_EMAIL, and does nothing when
 * that is empty: the deploy step (`release`) runs it every time, so setting
 * the variable on a new deployment creates the first admin.
 */
async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(CreateAdminModule, {
    logger: ['error', 'warn'],
  });
  try {
    const config = context.get<ConfigService<Env, true>>(ConfigService);
    const email = (
      process.argv[2] ??
      config.get('BOOTSTRAP_ADMIN_EMAIL', { infer: true }) ??
      ''
    ).trim();
    if (!email) {
      console.warn('Admin: BOOTSTRAP_ADMIN_EMAIL is empty, so no admin account was created.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Error(`Not an email address: ${email}`);

    const mailer = context.get(MailerService);
    const loginUrl = new URL('/admin/login', config.get('WEB_ORIGIN', { infer: true })).toString();
    await dataSource.initialize();
    const result = await createAdmin(dataSource, (to, message) => mailer.send(to, message), {
      email,
      loginUrl,
    });
    if (result.status === 'CREATED') {
      console.warn(`Admin: created ${email} and emailed the temporary password.`);
    } else if (result.status === 'EXISTS') {
      console.warn(`Admin: ${email} is already an admin; nothing changed.`);
    } else {
      throw new Error(
        `${email} already belongs to ${result.role === Role.EMPLOYER ? 'an employer' : 'a trainee'} account. Use another email for the admin.`,
      );
    }
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
    await context.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
