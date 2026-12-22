import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { ADMIN_CODE_LENGTH } from '@up-skills-hub/shared';
import * as argon2 from 'argon2';

/** 32 random bytes as base64url (43 characters): refresh and reset tokens. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Tokens and codes are stored as SHA-256 hashes, never in plain text. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Uniformly random numeric code, zero-padded, e.g. "042917". */
export function numericCode(length = ADMIN_CODE_LENGTH): string {
  return String(randomInt(0, 10 ** length)).padStart(length, '0');
}

export const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id });

/**
 * Checks a password. When there is no account (hash null), it still runs a
 * real Argon2 verification against a throwaway hash so the response time does
 * not reveal whether the account exists.
 */
let decoyHash: Promise<string> | null = null;
export async function verifyPassword(hash: string | null, password: string): Promise<boolean> {
  if (!hash) {
    decoyHash ??= hashPassword(randomToken());
    await argon2.verify(await decoyHash, password).catch(() => false);
    return false;
  }
  return argon2.verify(hash, password).catch(() => false);
}

/** A generated password for accounts created by the system (FR-AUTH-02, FR-AUTH-04). */
export function generatePassword(): string {
  // 12 characters from an unambiguous alphabet, always with a letter and a digit.
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const chars = [letters[randomInt(letters.length)], digits[randomInt(digits.length)]];
  while (chars.length < 12) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
