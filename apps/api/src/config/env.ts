import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

/**
 * Every environment variable the API reads. The app refuses to start when one
 * is missing or invalid. Keep `.env.example` in step with this schema.
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isLocalHost(host: string): boolean {
  return LOCAL_HOSTS.has(host.toLowerCase());
}

/**
 * How the API sends email. LOG sends nothing and writes each email, passwords
 * and links included, to the API's log: a stopgap for when no email provider
 * can deliver in production (no verified domain, SMTP blocked); development
 * has Mailpit and does not need it. Anyone who can read the logs
 * can then read those emails, so switch back as soon as email works.
 */
export const MailTransport = {
  SMTP: 'SMTP',
  RESEND: 'RESEND',
  BREVO: 'BREVO',
  LOG: 'LOG',
} as const;
export type MailTransport = (typeof MailTransport)[keyof typeof MailTransport];

/** Resend in production (Railway blocks outgoing SMTP), SMTP (Mailpit) elsewhere. */
function defaultMailTransport(nodeEnv: string): MailTransport {
  return nodeEnv === 'production' ? MailTransport.RESEND : MailTransport.SMTP;
}

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGIN: z.url(),
    DATABASE_URL: z.url(),
    DATABASE_LOGGING: booleanString,
    THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),
    /**
     * Express "trust proxy": which hops may set X-Forwarded-For. The web app
     * calls the API from its server and forwards the visitor's address, so rate
     * limits apply per visitor. "loopback" fits local development; in
     * production use the proxy hop count or the web server's address range.
     */
    TRUST_PROXY: z.string().default('loopback'),
    /**
     * CT1 certificates are printed to PDF by headless Chromium (FR-CRT-21).
     * Empty uses Playwright's own download (`pnpm --filter web exec playwright
     * install chromium`); on Railway, the system Chromium (docs/deployment.md).
     */
    CHROMIUM_PATH: z.string().trim().optional(),
    /** Stricter limit for login, password and sign-up endpoints, per IP per THROTTLE_TTL_MS. */
    AUTH_THROTTLE_LIMIT: z.coerce.number().int().positive().default(10),
    /** Certificate lookups on /verify per visitor per THROTTLE_TTL_MS (FR-CRT-42). */
    VERIFY_THROTTLE_LIMIT: z.coerce.number().int().positive().default(30),

    /** Signs the short-lived access token. Generate with `openssl rand -base64 48`. */
    JWT_ACCESS_SECRET: z.string().min(32, 'Use at least 32 characters.'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    /** FR-AUTH-11: a session without "Remember me" ends after this much inactivity. */
    SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(120),
    /** "Remember me" keeps the session for this many days. */
    SESSION_REMEMBER_DAYS: z.coerce.number().int().positive().default(30),
    /** Cookies are Secure in production; plain http://localhost needs them off. */
    COOKIE_SECURE: booleanString,

    /**
     * Outgoing email. Defaults to RESEND in production and SMTP elsewhere;
     * set MAIL_TRANSPORT=RESEND or BREVO locally to try real sending.
     */
    MAIL_TRANSPORT: z
      .enum([MailTransport.SMTP, MailTransport.RESEND, MailTransport.BREVO, MailTransport.LOG])
      .optional(),
    /**
     * FR-AUTH-09: staff sign in with an emailed 6-digit code. OFF skips the
     * code (email and password only); only for while email cannot reach admins.
     */
    ADMIN_LOGIN_CODE: z.enum(['ON', 'OFF']).default('ON'),
    /** Resend API key (https://resend.com/api-keys); needed when sending through Resend. */
    RESEND_API_KEY: z.string().trim().optional(),
    /** Brevo API key (not its SMTP key); needed when sending through Brevo. */
    BREVO_API_KEY: z.string().trim().optional(),
    /**
     * Signs the simulated payment provider's webhook events (no real provider
     * exists, PR 3 decision). Optional: without it a random secret is used,
     * which works as long as one API process answers the webhooks.
     */
    SIMULATED_PAYMENTS_SECRET: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().trim().min(32).optional(),
    ),
    /** SMTP server: Mailpit from docker-compose.yml in development. */
    SMTP_HOST: z.string().min(1).default('localhost'),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_SECURE: booleanString,
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().min(1).default('Up Skills Hub <no-reply@upskillshub.rw>'),

    /**
     * File storage on an S3-compatible bucket: the SeaweedFS image in
     * docker/seaweedfs, run by docker-compose.yml in development (keys
     * dev/dev) and as the storage service on Railway. Files are private; the
     * API decides who may read them.
     */
    S3_ENDPOINT: z.url().default('http://localhost:9100'),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_BUCKET: z.string().min(3).default('up-skills-hub'),
    S3_ACCESS_KEY_ID: z.string().min(1).default('dev'),
    S3_SECRET_ACCESS_KEY: z.string().min(1).default('dev'),
    /**
     * Apply migrations, add missing programs and create the bootstrap admin
     * when the API starts (src/database/prepare-database.ts). Defaults to
     * true in production, so a deploy never runs against an old schema, and
     * false elsewhere, where `pnpm --filter api db:migrate` does it.
     */
    PREPARE_DATABASE_ON_START: z.enum(['true', 'false']).optional(),
    /**
     * Optional. When the API starts in production (or `pnpm --filter api release`) an admin account is
     * created for this email if none exists yet, and its temporary password is
     * emailed there. Leave empty once the first admin can log in.
     */
    BOOTSTRAP_ADMIN_EMAIL: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.union([z.literal(''), z.email()]))
      .default(''),

    /** Path-style URLs (http://host/bucket/key), needed by SeaweedFS and MinIO. */
    S3_FORCE_PATH_STYLE: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
  })
  .superRefine((env, ctx) => {
    const problem = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    const transport = env.MAIL_TRANSPORT ?? defaultMailTransport(env.NODE_ENV);
    if (transport === MailTransport.RESEND && !env.RESEND_API_KEY) {
      problem('RESEND_API_KEY', 'Set the Resend API key, or MAIL_TRANSPORT=SMTP.');
    }
    if (transport === MailTransport.BREVO && !env.BREVO_API_KEY) {
      problem('BREVO_API_KEY', 'Set the Brevo API key (not the SMTP key), or MAIL_TRANSPORT=SMTP.');
    }

    // The development defaults (Mailpit, SeaweedFS, plain http) would let a
    // production API start and then quietly lose every email and upload.
    if (env.NODE_ENV !== 'production') return;
    if (!env.WEB_ORIGIN.startsWith('https://')) {
      problem('WEB_ORIGIN', 'Use the https:// address of the website in production.');
    }
    if (!env.COOKIE_SECURE) problem('COOKIE_SECURE', 'Must be true in production.');
    if (transport === MailTransport.SMTP && isLocalHost(env.SMTP_HOST)) {
      problem('SMTP_HOST', "Set your email provider's SMTP server; localhost is Mailpit.");
    }
    if (isLocalHost(new URL(env.S3_ENDPOINT).hostname)) {
      problem('S3_ENDPOINT', "Set the production bucket's endpoint; localhost is SeaweedFS.");
    }
    if (env.S3_ACCESS_KEY_ID === 'dev' || env.S3_SECRET_ACCESS_KEY === 'dev') {
      problem('S3_ACCESS_KEY_ID', "Set the production bucket's access keys.");
    }
  })
  .transform((env) => ({
    ...env,
    MAIL_TRANSPORT: env.MAIL_TRANSPORT ?? defaultMailTransport(env.NODE_ENV),
    PREPARE_DATABASE_ON_START:
      env.PREPARE_DATABASE_ON_START === undefined
        ? env.NODE_ENV === 'production'
        : env.PREPARE_DATABASE_ON_START === 'true',
  }));

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
