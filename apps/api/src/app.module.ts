import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { type Env, validateEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { ContentModule } from './modules/content/content.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SkillsModule } from './modules/skills/skills.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { EmployersModule } from './modules/employers/employers.module';
import { HealthModule } from './modules/health/health.module';
import { LeadsModule } from './modules/leads/leads.module';
import { MailerModule } from './modules/mailer/mailer.module';
import { MessagesModule } from './modules/messages/messages.module';
import { ProgramsModule } from './modules/programs/programs.module';
import { DisputesModule } from './modules/disputes/disputes.module';
import { RatingsModule } from './modules/ratings/ratings.module';
import { RegistrationsModule } from './modules/registrations/registrations.module';
import { ReportsModule } from './modules/reports/reports.module';
import { StorageModule } from './modules/storage/storage.module';
import { TraineesModule } from './modules/trainees/trainees.module';
import { TrainersModule } from './modules/trainers/trainers.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    // Background jobs: expiring tasks past their deadline (FR-JOB-05).
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => [
        {
          ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
          limit: config.get('THROTTLE_LIMIT', { infer: true }),
        },
      ],
    }),
    DatabaseModule,
    MailerModule,
    StorageModule,
    AuditModule,
    HealthModule,
    UsersModule,
    TraineesModule,
    TrainersModule,
    CertificatesModule,
    EmployersModule,
    AuthModule,
    ProgramsModule,
    RegistrationsModule,
    ContentModule,
    SkillsModule,
    SettingsModule,
    PaymentsModule,
    TasksModule,
    MessagesModule,
    RatingsModule,
    DisputesModule,
    LeadsModule,
    ReportsModule,
  ],
  providers: [
    // Validate every body, query and param against its Zod DTO.
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    // Strip and validate response bodies declared with @ZodResponse.
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
