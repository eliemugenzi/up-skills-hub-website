import { Role } from '@up-skills-hub/shared';
import request from 'supertest';
import { type App } from 'supertest/types';
import {
  cookiesFrom,
  createTestApp,
  createTrainee,
  createUser,
  loginAsAdmin,
  PASSWORD,
  resetDatabase,
  seedPrograms,
  type TestApp,
} from './test-app';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const PDF = Buffer.from('%PDF-1.7\n%test\n');

const valid = {
  programs: [
    { slug: 'microsoft-excel-for-business', mode: 'ONSITE' },
    { slug: 'ai-for-business', mode: 'ONLINE' },
  ],
  languageSlug: 'english-a1',
  languageMode: 'ONLINE',
  academicInternship: false,
  fullName: 'Aline Uwase',
  email: 'Aline.Uwase@Example.com',
  phone: '0788 123 456',
  gender: 'FEMALE',
  country: 'RW',
  homeAddress: 'Remera, Gasabo, Kigali',
  institution: 'University of Rwanda',
  fieldOfStudy: 'Business',
  educationLevel: 'UNIVERSITY',
  hasLaptop: true,
  referralSource: 'WHATSAPP',
  message: 'Evening classes if possible.',
  feeTerms: true,
  consent: true,
};

describe('Registrations (e2e, FR-CRD-05, FR-INT-03, FR-ADM-01, FR-ADM-07)', () => {
  let ctx: TestApp;
  let server: App;

  const submit = (data: unknown) =>
    request(server).post('/api/registrations').field('data', JSON.stringify(data));

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedPrograms(ctx.db);
    ctx.mailer.sent.length = 0;
    ctx.storage.files.clear();
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
  });

  describe('POST /api/registrations', () => {
    it('is public and saves each choice with its own mode and the fee shown', async () => {
      await submit(valid)
        .attach('paymentProof', PNG, { filename: 'proof.png', contentType: 'image/png' })
        .expect(201, { ok: true });

      const [registration] = await ctx.db.query(
        `SELECT id, status, email, academic_internship, payment_proof_key, recommendation_letter_key, consent_at IS NOT NULL AS consented FROM registrations`,
      );
      expect(registration).toMatchObject({
        status: 'NEW',
        email: 'aline.uwase@example.com',
        academic_internship: false,
        payment_proof_key: `registrations/${registration.id}/payment-proof.png`,
        recommendation_letter_key: null,
        consented: true,
      });
      const choices = await ctx.db.query(
        `SELECT p.slug, o.slug AS option, c.mode, c.fee, c.payment_frequency
         FROM registration_choices c JOIN programs p ON p.id = c.program_id
         LEFT JOIN program_options o ON o.id = c.program_option_id ORDER BY c.sort_order`,
      );
      expect(choices).toEqual([
        {
          slug: 'microsoft-excel-for-business',
          option: null,
          mode: 'ONSITE',
          fee: 70000,
          payment_frequency: 'MONTHLY',
        },
        {
          slug: 'ai-for-business',
          option: null,
          mode: 'ONLINE',
          fee: 80000,
          payment_frequency: 'MONTHLY',
        },
        {
          slug: 'english-french-a1-a2',
          option: 'english-a1',
          mode: 'ONLINE',
          fee: 60000,
          payment_frequency: 'MONTHLY',
        },
      ]);
      expect(ctx.storage.files.get(registration.payment_proof_key)?.contentType).toBe('image/png');

      const confirmation = ctx.mailer.lastTo('Aline.Uwase@Example.com');
      expect(confirmation?.subject).toBe('We received your registration');
      expect(confirmation?.text).toContain(
        'Microsoft Excel for Business · Onsite · 70,000 RWF per month',
      );
      expect(confirmation?.text).toContain('English A1 · Online · 60,000 RWF per month');
      expect(ctx.mailer.lastTo('admin@example.com')?.subject).toBe('New registration: Aline Uwase');
    });

    it('records an exam preparation as paid once', async () => {
      await submit({
        ...valid,
        programs: [],
        languageSlug: 'english-exam-preparation',
        languageMode: 'ONSITE',
      }).expect(201);
      const [choice] = await ctx.db.query(
        `SELECT fee, payment_frequency FROM registration_choices`,
      );
      expect(choice).toEqual({ fee: 70000, payment_frequency: 'ONCE' });
    });

    it('keeps an intern’s recommendation letter, and ignores it for trainees', async () => {
      await submit({ ...valid, academicInternship: true })
        .attach('recommendationLetter', PDF, {
          filename: 'letter.pdf',
          contentType: 'application/pdf',
        })
        .expect(201);
      await submit({ ...valid, email: 'other@example.com' })
        .attach('recommendationLetter', PDF, {
          filename: 'letter.pdf',
          contentType: 'application/pdf',
        })
        .expect(201);
      const rows = await ctx.db.query(
        `SELECT academic_internship, recommendation_letter_key IS NOT NULL AS has_letter FROM registrations ORDER BY academic_internship`,
      );
      expect(rows).toEqual([
        { academic_internship: false, has_letter: false },
        { academic_internship: true, has_letter: true },
      ]);
      const [choice] = await ctx.db.query(
        `SELECT c.mode FROM registration_choices c JOIN programs p ON p.id = c.program_id WHERE p.kind = 'INTERNSHIP'`,
      );
      expect(choice).toEqual({ mode: null });
    });

    it('refuses a missing mode, an unknown program or one not offered in that mode', async () => {
      const noMode = await submit({ ...valid, programs: [{ slug: 'web-design' }] }).expect(400);
      expect(noMode.body.code).toBe('VALIDATION_FAILED');

      const unknown = await submit({
        ...valid,
        programs: [{ slug: 'cooking', mode: 'ONSITE' }],
      }).expect(400);
      expect(unknown.body.details).toEqual([
        { path: ['programs', 0, 'slug'], message: 'This program is not available.' },
      ]);

      await ctx.db.query(`UPDATE programs SET modes = '{ONSITE}' WHERE slug = 'ai-for-business'`);
      const wrongMode = await submit(valid).expect(400);
      expect(wrongMode.body.details[0].path).toEqual(['programs', 1, 'mode']);

      // A language level is not a program, and an unpublished program is not available.
      await submit({
        ...valid,
        programs: [{ slug: 'english-french-a1-a2', mode: 'ONSITE' }],
      }).expect(400);
      await ctx.db.query(
        `UPDATE programs SET is_published = false WHERE slug = 'microsoft-excel-for-business'`,
      );
      await submit(valid).expect(400);

      expect(await ctx.db.query(`SELECT 1 FROM registrations`)).toEqual([]);
      expect(ctx.storage.files.size).toBe(0);
    });

    it('refuses a file that is not what it claims to be', async () => {
      const res = await submit(valid)
        .attach('paymentProof', Buffer.from('<html>'), {
          filename: 'proof.png',
          contentType: 'image/png',
        })
        .expect(400);
      expect(res.body.details).toEqual([
        { path: ['paymentProof'], message: 'Upload a PNG, JPG or PDF file.' },
      ]);
      expect(await ctx.db.query(`SELECT 1 FROM registrations`)).toEqual([]);
    });

    it('refuses a body that is not valid JSON or misses the consent', async () => {
      await request(server).post('/api/registrations').field('data', '{oops').expect(400);
      await submit({ ...valid, consent: false }).expect(400);
    });
  });

  describe('Admin registrations', () => {
    async function registrationId(): Promise<string> {
      await submit(valid).expect(201);
      const [row] = await ctx.db.query(`SELECT id FROM registrations`);
      return row.id as string;
    }

    it('is for admins only', async () => {
      const id = await registrationId();
      await request(server).get('/api/admin/registrations').expect(401);
      await createTrainee(ctx.db);
      const login = await request(server)
        .post('/api/auth/login/trainee')
        .send({ memberId: 'USH-2026-0001', password: PASSWORD })
        .expect(200);
      const trainee = cookiesFrom(login.headers['set-cookie']);
      await request(server).get('/api/admin/registrations').set('Cookie', trainee).expect(403);
      await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', trainee)
        .expect(403);
    });

    it('lists and shows registrations with their choices', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const list = await request(server)
        .get('/api/admin/registrations')
        .set('Cookie', admin)
        .expect(200);
      expect(list.body.registrations).toHaveLength(1);
      expect(list.body.registrations[0]).toMatchObject({
        id,
        status: 'NEW',
        track: 'TRAINEE',
        memberId: null,
      });
      expect(list.body.registrations[0].choices[2]).toEqual({
        programSlug: 'english-french-a1-a2',
        programName: 'English & French A1–A2',
        optionSlug: 'english-a1',
        optionLabel: 'English A1',
        mode: 'ONLINE',
        fee: 60000,
        paymentFrequency: 'MONTHLY',
      });
      const closed = await request(server)
        .get('/api/admin/registrations?status=CLOSED')
        .set('Cookie', admin)
        .expect(200);
      expect(closed.body.registrations).toEqual([]);

      const detail = await request(server)
        .get(`/api/admin/registrations/${id}`)
        .set('Cookie', admin)
        .expect(200);
      expect(detail.body.registration).toMatchObject({
        institution: 'University of Rwanda',
        files: { paymentProof: false, recommendationLetter: false },
      });
      await request(server)
        .get('/api/admin/registrations/not-a-uuid')
        .set('Cookie', admin)
        .expect(400);
    });

    it('creates the trainee account, enrols them with their modes and emails the login', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const year = new Date().getFullYear();

      const res = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(res.body).toEqual({ memberId: `USH-${year}-0001`, created: true, enrolments: 3 });

      const enrolments = await ctx.db.query(
        `SELECT p.slug, o.slug AS option, e.mode, e.status FROM enrolments e
         JOIN programs p ON p.id = e.program_id LEFT JOIN program_options o ON o.id = e.program_option_id
         JOIN trainee_profiles t ON t.id = e.trainee_profile_id WHERE t.member_id = $1 ORDER BY p.number`,
        [`USH-${year}-0001`],
      );
      expect(enrolments).toEqual([
        { slug: 'ai-for-business', option: null, mode: 'ONLINE', status: 'ACTIVE' },
        { slug: 'microsoft-excel-for-business', option: null, mode: 'ONSITE', status: 'ACTIVE' },
        { slug: 'english-french-a1-a2', option: 'english-a1', mode: 'ONLINE', status: 'ACTIVE' },
      ]);
      const [registration] = await ctx.db.query(`SELECT status FROM registrations`);
      expect(registration.status).toBe('CLOSED');
      const [audit] = await ctx.db.query(
        `SELECT action, entity_id FROM audit_logs WHERE action LIKE 'registration.%'`,
      );
      expect(audit).toEqual({ action: 'registration.create_account', entity_id: id });

      // The emailed temporary password works, and must be changed first (FR-AUTH-03).
      const welcome = ctx.mailer.lastTo('aline.uwase@example.com');
      expect(welcome?.subject).toBe(`Your Up Skills Hub Trainee ID: USH-${year}-0001`);
      const password = /Temporary password: (\S+)/.exec(welcome?.text ?? '')?.[1];
      const login = await request(server)
        .post('/api/auth/login/trainee')
        .send({ memberId: `USH-${year}-0001`, password })
        .expect(200);
      expect(login.body.user).toMatchObject({
        mustChangePassword: true,
        memberKind: 'TRAINEE',
        program: 'Microsoft Excel for Business',
      });

      const again = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(again.body.code).toBe('ALREADY_ENROLLED');
      const list = await request(server).get('/api/admin/registrations').set('Cookie', admin);
      expect(list.body.registrations[0].memberId).toBe(`USH-${year}-0001`);
    });

    it('gives the internship track an intern ID', async () => {
      await submit({ ...valid, academicInternship: true }).expect(201);
      const [row] = await ctx.db.query(`SELECT id FROM registrations`);
      const admin = await loginAsAdmin(server, ctx.mailer);
      const res = await request(server)
        .post(`/api/admin/registrations/${row.id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(res.body.memberId).toBe(`USH-INT-${new Date().getFullYear()}-0001`);
      expect(res.body.enrolments).toBe(4);
    });

    it('adds the programs to an existing trainee with the same email, skipping repeats', async () => {
      await createTrainee(ctx.db, { email: 'aline.uwase@example.com', memberId: 'USH-2025-0042' });
      const first = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const res = await request(server)
        .post(`/api/admin/registrations/${first}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(res.body).toEqual({ memberId: 'USH-2025-0042', created: false, enrolments: 3 });
      expect(ctx.mailer.lastTo('aline.uwase@example.com')?.subject).toBe(
        'New programs on your Up Skills Hub account',
      );

      await submit(valid).expect(201);
      const [second] = await ctx.db.query(`SELECT id FROM registrations WHERE status = 'NEW'`);
      const repeat = await request(server)
        .post(`/api/admin/registrations/${second.id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(repeat.body).toEqual({ memberId: 'USH-2025-0042', created: false, enrolments: 0 });
    });

    it('refuses an email that belongs to an employer or staff account', async () => {
      await createUser(ctx.db, Role.EMPLOYER, 'aline.uwase@example.com');
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const res = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(res.body.code).toBe('EMAIL_TAKEN');
      expect(await ctx.db.query(`SELECT 1 FROM enrolments`)).toEqual([]);
    });
  });
});
