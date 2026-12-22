import { ErrorCode, RegistrationStatus } from '@up-skills-hub/shared';
import { ApiException } from '../../common/exceptions/api.exception';
import { assertRegistrationMove, canMoveRegistration } from './registration-status';

const { NEW, PAYMENT_RECEIVED, CONFIRMED, ACCOUNT_CREATED, CANCELLED } = RegistrationStatus;

describe('registration status (FR-ADM-07)', () => {
  it('moves forward one step at a time', () => {
    expect(canMoveRegistration(NEW, PAYMENT_RECEIVED)).toBe(true);
    expect(canMoveRegistration(PAYMENT_RECEIVED, CONFIRMED)).toBe(true);
    expect(canMoveRegistration(CONFIRMED, ACCOUNT_CREATED)).toBe(true);
  });

  it('never skips the payment or the confirmation', () => {
    expect(canMoveRegistration(NEW, CONFIRMED)).toBe(false);
    expect(canMoveRegistration(NEW, ACCOUNT_CREATED)).toBe(false);
    expect(canMoveRegistration(PAYMENT_RECEIVED, ACCOUNT_CREATED)).toBe(false);
  });

  it('can be cancelled until the account exists', () => {
    for (const from of [NEW, PAYMENT_RECEIVED, CONFIRMED]) {
      expect(canMoveRegistration(from, CANCELLED)).toBe(true);
    }
    expect(canMoveRegistration(ACCOUNT_CREATED, CANCELLED)).toBe(false);
  });

  it('treats an account created or a cancellation as final', () => {
    for (const to of Object.values(RegistrationStatus)) {
      expect(canMoveRegistration(ACCOUNT_CREATED, to)).toBe(false);
      expect(canMoveRegistration(CANCELLED, to)).toBe(false);
    }
  });

  it('refuses a wrong move with a 409 that says what to do', () => {
    expect(() => assertRegistrationMove(NEW, CONFIRMED)).toThrow(ApiException);
    const error = captureError(() => assertRegistrationMove(NEW, CONFIRMED));
    expect(error.getStatus()).toBe(409);
    expect(error.code).toBe(ErrorCode.INVALID_STATUS);
    expect(error.message).toBe('Record the registration fee payment first.');
  });
});

function captureError(run: () => void): ApiException {
  try {
    run();
  } catch (error) {
    return error as ApiException;
  }
  throw new Error('Expected an error.');
}
