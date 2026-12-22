import {
  generatePassword,
  hashPassword,
  numericCode,
  randomToken,
  sameHash,
  sha256,
  verifyPassword,
} from './crypto';
import { newPasswordSchema } from '@up-skills-hub/shared';

describe('auth crypto helpers', () => {
  it('makes 43-character url-safe tokens', () => {
    expect(randomToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(randomToken());
  });

  it('makes 6-digit codes, keeping leading zeros', () => {
    for (let i = 0; i < 50; i += 1) expect(numericCode()).toMatch(/^\d{6}$/);
  });

  it('compares hashes', () => {
    expect(sameHash(sha256('a'), sha256('a'))).toBe(true);
    expect(sameHash(sha256('a'), sha256('b'))).toBe(false);
  });

  it('generates passwords that meet the password rules (FR-AUTH-03)', () => {
    for (let i = 0; i < 50; i += 1)
      expect(newPasswordSchema.safeParse(generatePassword()).success).toBe(true);
  });

  it('verifies Argon2 hashes and rejects a missing account', async () => {
    const hash = await hashPassword('Kigali2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(hash, 'Kigali2026')).resolves.toBe(true);
    await expect(verifyPassword(hash, 'Kigali2027')).resolves.toBe(false);
    await expect(verifyPassword(null, 'Kigali2026')).resolves.toBe(false);
  });
});
