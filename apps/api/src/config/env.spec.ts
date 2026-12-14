import { validateEnv } from './env';

const valid = {
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgres://ush:ush@localhost:5434/up_skills_hub',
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

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ WEB_ORIGIN: valid.WEB_ORIGIN })).toThrow(/DATABASE_URL/);
  });
});
