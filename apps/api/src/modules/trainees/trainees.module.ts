import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from '../auth/session.entity';
import { ProgramsModule } from '../programs/programs.module';
import { Registration } from '../registrations/registration.entity';
import { User } from '../users/user.entity';
import { AdminTraineesController } from './admin-trainees.controller';
import { TraineeHomeController } from './trainee-home.controller';
import { TraineeHomeService } from './trainee-home.service';
import { AdminTraineesService } from './admin-trainees.service';
import { Enrolment } from './enrolment.entity';
import { MemberIdService } from './member-id.service';
import { TraineeAccountsService } from './trainee-accounts.service';
import { TraineeProfile } from './trainee-profile.entity';

/**
 * Trainee and intern accounts: creation for every source (FR-AUTH-01/02) and
 * the Admin's Trainees & Interns screen (FR-ADM-01). Public profiles build on this.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([TraineeProfile, Enrolment, User, Registration, Session]),
    ProgramsModule,
  ],
  controllers: [AdminTraineesController, TraineeHomeController],
  providers: [MemberIdService, TraineeAccountsService, AdminTraineesService, TraineeHomeService],
  exports: [MemberIdService, TraineeAccountsService, TypeOrmModule],
})
export class TraineesModule {}
