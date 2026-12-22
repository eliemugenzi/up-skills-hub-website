import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type Env, validateEnv } from '../config/env';
import { MailerModule } from '../modules/mailer/mailer.module';
import { MailerService } from '../modules/mailer/mailer.service';
import dataSource from './data-source';
import { prepareDatabase } from './prepare-database';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    MailerModule,
  ],
})
class ReleaseModule {}

/**
 * The same preparation the API does when it starts in production
 * (src/database/prepare-database.ts), as a command:
 *
 *   pnpm --filter api release
 *
 * Useful for preparing a database without starting the API.
 */
async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(ReleaseModule, {
    logger: ['log', 'error', 'warn'],
  });
  try {
    const config = context.get<ConfigService<Env, true>>(ConfigService);
    const mailer = context.get(MailerService);
    await dataSource.initialize();
    await prepareDatabase(dataSource, {
      bootstrapAdminEmail: config.get('BOOTSTRAP_ADMIN_EMAIL', { infer: true }),
      adminLoginUrl: new URL('/admin/login', config.get('WEB_ORIGIN', { infer: true })).toString(),
      send: (to, message) => mailer.send(to, message),
      log: (message) => Logger.log(message, 'PrepareDatabase'),
    });
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
    await context.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
