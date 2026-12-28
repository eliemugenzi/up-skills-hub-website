import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from '../auth/session.entity';
import { ProgramAnnouncement } from '../programs/program-announcement.entity';
import { ProgramsModule } from '../programs/programs.module';
import { SettingsModule } from '../settings/settings.module';
import { Registration } from '../registrations/registration.entity';
import { TrainersModule } from '../trainers/trainers.module';
import { User } from '../users/user.entity';
import { AdminTraineesController } from './admin-trainees.controller';
import { TraineeHomeController } from './trainee-home.controller';
import { TraineeHomeService } from './trainee-home.service';
import { AdminTraineesService } from './admin-trainees.service';
import { Enrolment } from './enrolment.entity';
import { EnrolmentFeePayment } from './enrolment-fee-payment.entity';
import {
  AdminInternshipRecordController,
  DeliverableFilesController,
  MyInternshipController,
} from './my-internship.controller';
import { Internship, InternshipDeliverable } from './internship.entity';
import { MyInternshipService } from './my-internship.service';
import { AdminEnrolmentProgressController, MyProgramController } from './my-program.controller';
import { MyProgramService } from './my-program.service';
import { MemberIdService } from './member-id.service';
import { TraineeAccountsService } from './trainee-accounts.service';
import { PortfolioProject } from './portfolio-project.entity';
import { TalentController } from './talent.controller';
import { TalentService } from './talent.service';
import { TraineeProfileController } from './trainee-profile.controller';
import { TraineeProfile } from './trainee-profile.entity';
import { TraineeProfileService } from './trainee-profile.service';
import { TraineeSkill } from './trainee-skill.entity';

/**
 * Trainee and intern accounts: creation for every source (FR-AUTH-01/02) and
 * the Admin's Trainees & Interns screen (FR-ADM-01). Public profiles build on this.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      TraineeProfile,
      Enrolment,
      User,
      Registration,
      Session,
      TraineeSkill,
      PortfolioProject,
      EnrolmentFeePayment,
      ProgramAnnouncement,
      Internship,
      InternshipDeliverable,
    ]),
    ProgramsModule,
    SettingsModule,
    TrainersModule,
  ],
  controllers: [
    AdminTraineesController,
    TraineeHomeController,
    TraineeProfileController,
    TalentController,
    MyProgramController,
    MyInternshipController,
    DeliverableFilesController,
    AdminInternshipRecordController,
    AdminEnrolmentProgressController,
  ],
  providers: [
    MemberIdService,
    TraineeAccountsService,
    AdminTraineesService,
    TraineeHomeService,
    TraineeProfileService,
    TalentService,
    MyProgramService,
    MyInternshipService,
  ],
  exports: [MemberIdService, TraineeAccountsService, TypeOrmModule],
})
export class TraineesModule {}
