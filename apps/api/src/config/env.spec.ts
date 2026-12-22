import { validateEnv } from './env';

const valid = {
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgres://ush:ush@localhost:5434/up_skills_hub',
  JWT_ACCESS_SECRET: 'a-test-secret-that-is-at-least-32-characters-long',
};

describe('validateEnv', () => {
  it('applies defaults and coerces types', () => {
    const env = validateEnv({ ...valid, PORT: '4100', DATABASE_LOGGING: 'true' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4100,
      DATABASE_LOGGING: true,
      THROTTLE_LIMIT: 120,
    });
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnv({ ...valid, JWT_ACCESS_SECRET: 'short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ WEB_ORIGIN: valid.WEB_ORIGIN })).toThrow(/DATABASE_URL/);
  });

  it('sends through SMTP (Mailpit) outside production, even with a Resend key', () => {
    expect(validateEnv({ ...valid, RESEND_API_KEY: 're_key' }).MAIL_TRANSPORT).toBe('SMTP');
  });

  it('prepares the database on start only in production, unless told otherwise', () => {
    expect(validateEnv(valid).PREPARE_DATABASE_ON_START).toBe(false);
    expect(
      validateEnv({ ...valid, PREPARE_DATABASE_ON_START: 'true' }).PREPARE_DATABASE_ON_START,
    ).toBe(true);
  });

  it('needs a Resend key when MAIL_TRANSPORT=RESEND is chosen', () => {
    expect(() => validateEnv({ ...valid, MAIL_TRANSPORT: 'RESEND' })).toThrow(/RESEND_API_KEY/);
  });

  describe('in production', () => {
    const production = {
      ...valid,
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://upskillshub.rw',
      DATABASE_URL: 'postgres://app:secret@postgres.railway.internal:5432/railway',
      COOKIE_SECURE: 'true',
      RESEND_API_KEY: 're_production_key',
      S3_ENDPOINT: 'https://storage.example.com',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'key-secret',
    };

    it('accepts real email, storage and https settings, sending through Resend', () => {
      expect(validateEnv(production)).toMatchObject({
        NODE_ENV: 'production',
        COOKIE_SECURE: true,
        MAIL_TRANSPORT: 'RESEND',
        PREPARE_DATABASE_ON_START: true,
      });
    });

    it('accepts an outside SMTP server instead of Resend', () => {
      const env = validateEnv({
        ...production,
        RESEND_API_KEY: undefined,
        MAIL_TRANSPORT: 'SMTP',
        SMTP_HOST: 'smtp.example.com',
      });
      expect(env.MAIL_TRANSPORT).toBe('SMTP');
    });

    it.each([
      ['WEB_ORIGIN', { WEB_ORIGIN: 'http://upskillshub.rw' }],
      ['COOKIE_SECURE', { COOKIE_SECURE: 'false' }],
      ['RESEND_API_KEY', { RESEND_API_KEY: undefined }],
      ['SMTP_HOST', { MAIL_TRANSPORT: 'SMTP' }],
      ['S3_ENDPOINT', { S3_ENDPOINT: undefined }],
      ['S3_ACCESS_KEY_ID', { S3_ACCESS_KEY_ID: undefined }],
    ])('refuses the development default for %s', (name, change) => {
      expect(() => validateEnv({ ...production, ...change })).toThrow(new RegExp(name));
    });
  });
});
