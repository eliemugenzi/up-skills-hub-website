import { HttpStatus, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import {
  adminLoginSchema,
  employerLoginSchema,
  ErrorCode,
  traineeLoginSchema,
} from '@up-skills-hub/shared';
import { Strategy } from 'passport-local';
import { type ZodType } from 'zod';
import { ApiException } from '../../../common/exceptions/api.exception';
import { type User } from '../../users/user.entity';
import { AuthService } from '../auth.service';

/**
 * Passport runs in a guard, before Nest's validation pipe, so the strategies
 * validate the credentials with the shared schemas themselves.
 */
function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiException(
      HttpStatus.BAD_REQUEST,
      ErrorCode.VALIDATION_FAILED,
      'The request is invalid.',
      result.error.issues,
    );
  }
  return result.data;
}

/** FR-AUTH-01: Trainee or Intern ID + password. */
@Injectable()
export class TraineeLocalStrategy extends PassportStrategy(Strategy, 'trainee-local') {
  constructor(private readonly auth: AuthService) {
    super({ usernameField: 'memberId', passwordField: 'password' });
  }

  validate(memberId: string, password: string): Promise<User> {
    return this.auth.validateTrainee(parse(traineeLoginSchema, { memberId, password }));
  }
}

/** FR-AUTH-04: employer email + password. */
@Injectable()
export class EmployerLocalStrategy extends PassportStrategy(Strategy, 'employer-local') {
  constructor(private readonly auth: AuthService) {
    super({ usernameField: 'email', passwordField: 'password' });
  }

  validate(email: string, password: string): Promise<User> {
    return this.auth.validateEmployer(parse(employerLoginSchema, { email, password }));
  }
}

/** FR-AUTH-09 step 1: staff email + password (the emailed code follows). */
@Injectable()
export class AdminLocalStrategy extends PassportStrategy(Strategy, 'admin-local') {
  constructor(private readonly auth: AuthService) {
    super({ usernameField: 'email', passwordField: 'password' });
  }

  validate(email: string, password: string): Promise<User> {
    const input = parse(adminLoginSchema, { email, password });
    return this.auth.validateAdmin(input.email, input.password);
  }
}
