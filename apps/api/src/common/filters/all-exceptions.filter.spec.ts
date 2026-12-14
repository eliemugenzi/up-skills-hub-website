import { ForbiddenException, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '@up-skills-hub/shared';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();

  beforeAll(() => {
    // Keep expected error logs out of the test output.
    jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  });

  it('maps HTTP exceptions to their code and message', () => {
    expect(filter.toApiError(new NotFoundException('Task not found'))).toEqual({
      statusCode: 404,
      code: ErrorCode.NOT_FOUND,
      message: 'Task not found',
    });
    expect(filter.toApiError(new ForbiddenException())).toMatchObject({
      statusCode: 403,
      code: ErrorCode.FORBIDDEN,
    });
  });

  it('maps 429 to TOO_MANY_REQUESTS', () => {
    const error = new HttpException('Slow down', HttpStatus.TOO_MANY_REQUESTS);
    expect(filter.toApiError(error).code).toBe(ErrorCode.TOO_MANY_REQUESTS);
  });

  it('returns Zod issues as details for validation errors', () => {
    const result = z.object({ email: z.email() }).safeParse({ email: 'nope' });
    const body = filter.toApiError(new ZodValidationException(result.error));

    expect(body.statusCode).toBe(400);
    expect(body.code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(body.details).toEqual([expect.objectContaining({ path: ['email'] })]);
  });

  it('hides the details of unexpected errors', () => {
    expect(filter.toApiError(new Error('connection string leaked'))).toEqual({
      statusCode: 500,
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Something went wrong. Please try again.',
    });
  });
});
