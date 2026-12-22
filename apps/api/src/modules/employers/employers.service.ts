import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  type EmployerHome,
  type EmployerRegistration,
  ErrorCode,
  Role,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { MailerService } from '../mailer/mailer.service';
import { employerRequestReceivedEmail } from '../mailer/templates';
import { User } from '../users/user.entity';
import { EmployerProfile } from './employer-profile.entity';

/** Employer accounts: the public sign-up request (FR-AUTH-05). Approval comes with AD7 (FR-ADM-02). */
@Injectable()
export class EmployersService {
  private readonly logger = new Logger(EmployersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailer: MailerService,
  ) {}

  /**
   * Creates a PENDING employer with no password. The Admin approves it later,
   * which generates and emails the password (FR-AUTH-04).
   */
  async register(input: EmployerRegistration): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const taken = await manager.getRepository(User).existsBy({ email: input.email });
        if (taken) throw this.emailTaken();
        const user = await manager.getRepository(User).save(
          manager.getRepository(User).create({
            role: Role.EMPLOYER,
            email: input.email,
            phone: input.phone,
            passwordHash: null,
            status: UserStatus.PENDING,
            mustChangePassword: true,
          }),
        );
        await manager.getRepository(EmployerProfile).insert({
          userId: user.id,
          type: input.accountType,
          name: input.name,
          contactPerson: input.contactPerson,
          tin: input.tin ?? null,
          website: input.companyWebsite ?? null,
          description: input.description,
          approvedBy: null,
          approvedAt: null,
        });
      });
    } catch (error) {
      // Two requests with the same email at once: the unique index catches the second.
      if ((error as { code?: string }).code === '23505') throw this.emailTaken();
      throw error;
    }

    try {
      await this.mailer.send(
        input.email,
        employerRequestReceivedEmail(input.contactPerson, input.name),
      );
    } catch {
      this.logger.warn('Employer request saved, but the confirmation email was not sent');
    }
  }

  private emailTaken(): ApiException {
    return new ApiException(
      HttpStatus.CONFLICT,
      ErrorCode.EMAIL_TAKEN,
      'An account with this email already exists. Log in, or reset your password.',
    );
  }

  /** AD5: the employer's own company details. */
  async home(userId: string): Promise<EmployerHome> {
    const profile = await this.dataSource
      .getRepository(EmployerProfile)
      .findOne({ where: { userId }, relations: { user: true } });
    if (!profile) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'No employer profile.');
    }
    return {
      name: profile.name,
      type: profile.type,
      contactPerson: profile.contactPerson,
      email: profile.user?.email ?? null,
      phone: profile.user?.phone ?? null,
      website: profile.website,
      approvedAt: profile.approvedAt?.toISOString() ?? null,
    };
  }
}
