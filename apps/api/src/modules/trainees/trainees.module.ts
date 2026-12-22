import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Enrolment } from './enrolment.entity';
import { MemberIdService } from './member-id.service';
import { TraineeProfile } from './trainee-profile.entity';

/** Trainee and intern profiles. Admin creation (FR-ADM-01) and public profiles build on this. */
@Module({
  imports: [TypeOrmModule.forFeature([TraineeProfile, Enrolment])],
  providers: [MemberIdService],
  exports: [MemberIdService, TypeOrmModule],
})
export class TraineesModule {}
