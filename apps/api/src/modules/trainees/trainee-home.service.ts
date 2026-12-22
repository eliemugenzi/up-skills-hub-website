import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode, MemberKind, type TraineeHome } from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { Registration } from '../registrations/registration.entity';
import { Enrolment } from './enrolment.entity';
import { TraineeProfile } from './trainee-profile.entity';

/** The Kigali date (UTC+2) of an instant, YYYY-MM-DD. */
const kigaliDate = (at: Date) =>
  new Date(at.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * AD3/AD4: what a trainee or intern sees on their home: their programs with
 * fees and progress, completion badges, the internship stage and whether
 * the recommendation letter was received. Only their own data.
 */
@Injectable()
export class TraineeHomeService {
  constructor(private readonly dataSource: DataSource) {}

  async home(userId: string): Promise<TraineeHome> {
    const profile = await this.dataSource
      .getRepository(TraineeProfile)
      .findOne({ where: { userId }, relations: { user: true } });
    if (!profile) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'No trainee profile.');
    }
    const [enrolments, letters] = await Promise.all([
      this.dataSource
        .getRepository(Enrolment)
        .createQueryBuilder('enrolment')
        .innerJoinAndSelect('enrolment.program', 'program')
        .leftJoinAndSelect('enrolment.programOption', 'option')
        .where('enrolment.traineeProfileId = :id', { id: profile.id })
        .orderBy('enrolment.createdAt', 'ASC')
        .getMany(),
      profile.kind === MemberKind.INTERN
        ? this.dataSource
            .getRepository(Registration)
            .createQueryBuilder('registration')
            .where('registration.traineeProfileId = :id', { id: profile.id })
            .andWhere('registration.recommendationLetterKey IS NOT NULL')
            .getCount()
        : 0,
    ]);
    return {
      memberId: profile.memberId,
      kind: profile.kind,
      fullName: profile.fullName,
      email: profile.user?.email ?? null,
      programs: enrolments.map((enrolment) => {
        const program = enrolment.program!;
        return {
          enrolmentId: enrolment.id,
          slug: program.slug,
          name: enrolment.programOption?.label ?? program.name,
          internship: program.kind === 'INTERNSHIP',
          mode: enrolment.mode,
          status: enrolment.status,
          completedOn: enrolment.completedOn,
          startedOn: kigaliDate(enrolment.createdAt),
          durationValue: program.durationValue,
          durationUnit: program.durationUnit,
          fee: program.fee,
          paymentFrequency: program.paymentFrequency,
          stage: enrolment.stage,
        };
      }),
      recommendationLetter: letters > 0,
    };
  }
}
