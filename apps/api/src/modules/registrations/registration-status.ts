import { HttpStatus } from '@nestjs/common';
import { ErrorCode, RegistrationStatus } from '@up-skills-hub/shared';
import { ApiException } from '../../common/exceptions/api.exception';

/**
 * FR-ADM-07: the only moves a registration can make, defined once.
 *
 *   NEW → PAYMENT_RECEIVED → CONFIRMED → ACCOUNT_CREATED
 *
 * and CANCELLED from any status before the account exists. ACCOUNT_CREATED
 * and CANCELLED are final.
 */
export const REGISTRATION_TRANSITIONS: Record<RegistrationStatus, readonly RegistrationStatus[]> = {
  NEW: [RegistrationStatus.PAYMENT_RECEIVED, RegistrationStatus.CANCELLED],
  PAYMENT_RECEIVED: [RegistrationStatus.CONFIRMED, RegistrationStatus.CANCELLED],
  CONFIRMED: [RegistrationStatus.ACCOUNT_CREATED, RegistrationStatus.CANCELLED],
  ACCOUNT_CREATED: [],
  CANCELLED: [],
};

export function canMoveRegistration(from: RegistrationStatus, to: RegistrationStatus): boolean {
  return REGISTRATION_TRANSITIONS[from].includes(to);
}

const REASONS: Record<RegistrationStatus, string> = {
  NEW: 'Record the registration fee payment first.',
  PAYMENT_RECEIVED: 'Confirm the registration first.',
  CONFIRMED: 'This registration is already confirmed.',
  ACCOUNT_CREATED: 'An account was already created from this registration.',
  CANCELLED: 'This registration was cancelled.',
};

/** Throws 409 INVALID_STATUS, with a message that says what to do, when the move is not allowed. */
export function assertRegistrationMove(from: RegistrationStatus, to: RegistrationStatus): void {
  if (canMoveRegistration(from, to)) return;
  throw new ApiException(HttpStatus.CONFLICT, ErrorCode.INVALID_STATUS, REASONS[from], {
    status: from,
  });
}
