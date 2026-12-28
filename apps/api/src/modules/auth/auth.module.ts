import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { SettingsModule } from '../settings/settings.module';
import { MaintenanceGuard } from '../../common/guards/maintenance.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { type Env } from '../../config/env';
import { UsersModule } from '../users/users.module';
import { AdminLoginChallenge } from './admin-login-challenge.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginAttempt } from './login-attempt.entity';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { Session } from './session.entity';
import { SessionsService } from './sessions.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import {
  AdminLocalStrategy,
  EmployerLocalStrategy,
  TraineeLocalStrategy,
} from './strategies/local.strategies';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    TypeOrmModule.forFeature([Session, PasswordResetToken, AdminLoginChallenge, LoginAttempt]),
    SettingsModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionsService,
    LoginAttemptsService,
    TraineeLocalStrategy,
    EmployerLocalStrategy,
    AdminLocalStrategy,
    JwtStrategy,
    // Every endpoint needs a login unless it is @Public(); then @Roles() is checked.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // S5: while maintenance mode is on, only admins get through.
    { provide: APP_GUARD, useClass: MaintenanceGuard },
  ],
})
export class AuthModule {}
