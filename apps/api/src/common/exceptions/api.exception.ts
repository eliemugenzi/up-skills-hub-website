import { HttpException, type HttpStatus } from '@nestjs/common';
import { type ErrorCode } from '@up-skills-hub/shared';

/**
 * An HTTP error with a specific `ErrorCode` (and optional details), for cases
 * the web app must tell apart, e.g. INVALID_CREDENTIALS with attempts left.
 * The global filter turns it into `{ statusCode, code, message, details }`.
 */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message, status);
  }
}
