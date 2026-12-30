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

    it('stores the phone with the country code of the chosen country', async () => {
      await submit(valid).expect(201);
      await submit({
        ...valid,
        email: 'brazil@example.com',
        country: 'BR',
        phone: '11 91234-5678',
      }).expect(201);
      const rows: { country: string; phone: string }[] = await ctx.db.query(
        `SELECT country, phone FROM registrations ORDER BY country`,
      );
      expect(rows).toEqual([
        { country: 'BR', phone: '+5511912345678' },
        { country: 'RW', phone: '+250788123456' },
      ]);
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
      await submit({ ...valid, academicInternship: true, internshipTrack: 'ICT' })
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

    const payment = {
      amount: 5000,
      method: 'MTN_MOMO',
      reference: 'MP261216.0812.K39104',
      paidOn: '2026-12-16',
    };

    /** Records the registration fee and confirms, so the account can be created. */
    async function ready(id: string, admin: string): Promise<void> {
      await request(server)
        .post(`/api/admin/registrations/${id}/payment`)
        .set('Cookie', admin)
        .send(payment)
        .expect(200);
      await request(server)
        .post(`/api/admin/registrations/${id}/confirm`)
        .set('Cookie', admin)
        .expect(200);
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
      const calls = [
        request(server).get('/api/admin/registrations/counts'),
        request(server).get('/api/admin/registrations/export'),
        request(server).get(`/api/admin/registrations/${id}`),
        request(server).get(`/api/admin/registrations/${id}/files/paymentProof`),
        request(server).post(`/api/admin/registrations/${id}/payment`).send(payment),
        request(server).post(`/api/admin/registrations/${id}/confirm`),
        request(server).post(`/api/admin/registrations/${id}/cancel`).send({}),
        request(server).put(`/api/admin/registrations/${id}/notes`).send({ notes: 'x' }),
        request(server).post(`/api/admin/registrations/${id}/trainee`),
      ];
      for (const call of calls) await call.set('Cookie', trainee).expect(403);
      await request(server).post(`/api/admin/registrations/${id}/confirm`).expect(401);
      const [row] = await ctx.db.query(`SELECT status FROM registrations`);
      expect(row.status).toBe('NEW');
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
        hasPaymentProof: false,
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
      expect(list.body.counts).toEqual({
        NEW: 1,
        PAYMENT_RECEIVED: 0,
        CONFIRMED: 0,
        ACCOUNT_CREATED: 0,
        CANCELLED: 0,
      });
      const cancelled = await request(server)
        .get('/api/admin/registrations?status=CANCELLED')
        .set('Cookie', admin)
        .expect(200);
      expect(cancelled.body.registrations).toEqual([]);
      await request(server)
        .get('/api/admin/registrations?status=CLOSED')
        .set('Cookie', admin)
        .expect(400);

      const detail = await request(server)
        .get(`/api/admin/registrations/${id}`)
        .set('Cookie', admin)
        .expect(200);
      expect(detail.body.registration).toMatchObject({
        institution: 'University of Rwanda',
        files: { paymentProof: null, recommendationLetter: null },
        payment: null,
        internalNotes: null,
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
      await ready(id, admin);

      const res = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(res.body).toEqual({
        memberId: `USH-${year}-TRA-MEB-000500`,
        created: true,
        enrolments: 3,
      });

      const enrolments = await ctx.db.query(
        `SELECT p.slug, o.slug AS option, e.mode, e.status FROM enrolments e
         JOIN programs p ON p.id = e.program_id LEFT JOIN program_options o ON o.id = e.program_option_id
         JOIN trainee_profiles t ON t.id = e.trainee_profile_id WHERE t.member_id = $1 ORDER BY p.number`,
        [`USH-${year}-TRA-MEB-000500`],
      );
      expect(enrolments).toEqual([
        { slug: 'ai-for-business', option: null, mode: 'ONLINE', status: 'ACTIVE' },
        { slug: 'microsoft-excel-for-business', option: null, mode: 'ONSITE', status: 'ACTIVE' },
        { slug: 'english-french-a1-a2', option: 'english-a1', mode: 'ONLINE', status: 'ACTIVE' },
      ]);
      const [registration] = await ctx.db.query(`SELECT status FROM registrations`);
      expect(registration.status).toBe('ACCOUNT_CREATED');
      const audit = await ctx.db.query(
        `SELECT action, entity_id FROM audit_logs WHERE action LIKE 'registration.%' ORDER BY created_at`,
      );
      expect(audit).toEqual([
        { action: 'registration.record_payment', entity_id: id },
        { action: 'registration.confirm', entity_id: id },
        { action: 'registration.create_account', entity_id: id },
      ]);

      // The emailed temporary password works, and must be changed first (FR-AUTH-03).
      const welcome = ctx.mailer.lastTo('aline.uwase@example.com');
      expect(welcome?.subject).toBe(`Your Up Skills Hub Trainee ID: USH-${year}-TRA-MEB-000500`);
      const password = /Temporary password: (\S+)/.exec(welcome?.text ?? '')?.[1];
      const login = await request(server)
        .post('/api/auth/login/trainee')
        .send({ memberId: `USH-${year}-TRA-MEB-000500`, password })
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
      expect(list.body.registrations[0].memberId).toBe(`USH-${year}-TRA-MEB-000500`);
    });

    it('gives the internship track an intern ID', async () => {
      await submit({ ...valid, academicInternship: true, internshipTrack: 'ICT' }).expect(201);
      const [row] = await ctx.db.query(`SELECT id FROM registrations`);
      const admin = await loginAsAdmin(server, ctx.mailer);
      await ready(row.id, admin);
      const res = await request(server)
        .post(`/api/admin/registrations/${row.id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      expect(res.body.memberId).toBe(`USH-${new Date().getFullYear()}-INT-ICT-000500`);
      expect(res.body.enrolments).toBe(4);
    });

    it('previews the next ID and lets the Admin correct the internship area (FR-ID-01, SRD 5.1)', async () => {
      const year = new Date().getFullYear();
      await submit(valid).expect(201);
      await submit({
        ...valid,
        email: 'intern@example.com',
        academicInternship: true,
        internshipTrack: 'ICT',
      }).expect(201);
      const rows: { id: string; academic_internship: boolean }[] = await ctx.db.query(
        `SELECT id, academic_internship FROM registrations`,
      );
      const trainee = rows.find((row) => !row.academic_internship)!.id;
      const intern = rows.find((row) => row.academic_internship)!.id;
      const admin = await loginAsAdmin(server, ctx.mailer);
      const detail = async (id: string) =>
        (
          await request(server)
            .get(`/api/admin/registrations/${id}`)
            .set('Cookie', admin)
            .expect(200)
        ).body.registration;
      expect((await detail(trainee)).nextMemberId).toBe(`USH-${year}-TRA-MEB-000500`);
      expect(await detail(intern)).toMatchObject({
        internshipTrack: 'ICT',
        nextMemberId: `USH-${year}-INT-ICT-000500`,
      });

      await ready(intern, admin);
      await request(server)
        .post(`/api/admin/registrations/${intern}/trainee`)
        .set('Cookie', admin)
        .send({ internshipTrack: 'XX' })
        .expect(400);
      const res = await request(server)
        .post(`/api/admin/registrations/${intern}/trainee`)
        .set('Cookie', admin)
        .send({ internshipTrack: 'BM' })
        .expect(201);
      expect(res.body.memberId).toBe(`USH-${year}-INT-BM-000500`);
      expect(await detail(intern)).toMatchObject({ internshipTrack: 'BM', nextMemberId: null });
      const tracks = await ctx.db.query(
        `SELECT e.internship_track FROM enrolments e JOIN programs p ON p.id = e.program_id
          WHERE p.kind = 'INTERNSHIP'`,
      );
      expect(tracks).toEqual([{ internship_track: 'BM' }]);
    });

    it('explains when the first program has no code yet', async () => {
      await ctx.db.query(
        `UPDATE programs SET code = NULL WHERE slug = 'microsoft-excel-for-business'`,
      );
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const detail = await request(server)
        .get(`/api/admin/registrations/${id}`)
        .set('Cookie', admin)
        .expect(200);
      expect(detail.body.registration.nextMemberId).toBeNull();
      await ready(id, admin);
      const res = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(res.body).toMatchObject({
        code: 'PROGRAM_CODE_MISSING',
        message:
          'Microsoft Excel for Business has no program code yet. Add one in Programs, then create the account.',
      });
      expect(
        (await ctx.db.query(`SELECT count(*)::int AS n FROM users WHERE role = 'TRAINEE'`))[0].n,
      ).toBe(0);
    });

    it('adds the programs to an existing trainee with the same email, skipping repeats', async () => {
      await createTrainee(ctx.db, { email: 'aline.uwase@example.com', memberId: 'USH-2025-0042' });
      const first = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      await ready(first, admin);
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
      await ready(second.id, admin);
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
      await ready(id, admin);
      const res = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(res.body.code).toBe('EMAIL_TAKEN');
      expect(await ctx.db.query(`SELECT 1 FROM enrolments`)).toEqual([]);
    });

    it('creates an account only after the fee is recorded and the registration confirmed', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const early = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(early.body).toMatchObject({
        code: 'INVALID_STATUS',
        message: 'Record the registration fee payment first.',
      });
      await request(server)
        .post(`/api/admin/registrations/${id}/confirm`)
        .set('Cookie', admin)
        .expect(409);

      const recorded = await request(server)
        .post(`/api/admin/registrations/${id}/payment`)
        .set('Cookie', admin)
        .send(payment)
        .expect(200);
      expect(recorded.body.registration).toMatchObject({
        status: 'PAYMENT_RECEIVED',
        payment: { ...payment, recordedBy: 'admin' },
      });
      await request(server)
        .post(`/api/admin/registrations/${id}/payment`)
        .set('Cookie', admin)
        .send(payment)
        .expect(409);
      const notYet = await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(409);
      expect(notYet.body.message).toBe('Confirm the registration first.');

      const confirmed = await request(server)
        .post(`/api/admin/registrations/${id}/confirm`)
        .set('Cookie', admin)
        .expect(200);
      expect(confirmed.body.registration.status).toBe('CONFIRMED');
      await request(server)
        .post(`/api/admin/registrations/${id}/trainee`)
        .set('Cookie', admin)
        .expect(201);
      const late = await request(server)
        .post(`/api/admin/registrations/${id}/cancel`)
        .set('Cookie', admin)
        .send({})
        .expect(409);
      expect(late.body.code).toBe('INVALID_STATUS');
    });

    it('checks the payment details', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const post = (body: object) =>
        request(server)
          .post(`/api/admin/registrations/${id}/payment`)
          .set('Cookie', admin)
          .send(body);
      await post({ ...payment, reference: '' }).expect(400);
      await post({ ...payment, amount: 0 }).expect(400);
      await post({ ...payment, amount: 5000.5 }).expect(400);
      await post({ ...payment, method: 'CARD' }).expect(400);
      await post({ ...payment, paidOn: '2999-01-01' }).expect(400);
      await post({ ...payment, paidOn: '16/12/2026' }).expect(400);
      // Cash needs no reference.
      const cash = await post({ amount: 5000, method: 'CASH', paidOn: '2026-12-16' }).expect(200);
      expect(cash.body.registration.payment).toMatchObject({ method: 'CASH', reference: null });
    });

    it('cancels with a reason kept in the audit log', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const res = await request(server)
        .post(`/api/admin/registrations/${id}/cancel`)
        .set('Cookie', admin)
        .send({ reason: 'Registered twice.' })
        .expect(200);
      expect(res.body.registration.status).toBe('CANCELLED');
      const [audit] = await ctx.db.query(
        `SELECT metadata FROM audit_logs WHERE action = 'registration.cancel'`,
      );
      expect(audit.metadata).toEqual({ reason: 'Registered twice.' });
      await request(server)
        .post(`/api/admin/registrations/${id}/payment`)
        .set('Cookie', admin)
        .send(payment)
        .expect(409);
    });

    it('saves staff notes without copying them to the audit log', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      const res = await request(server)
        .put(`/api/admin/registrations/${id}/notes`)
        .set('Cookie', admin)
        .send({ notes: '  Morning cohort, call on Monday.  ' })
        .expect(200);
      expect(res.body.registration.internalNotes).toBe('Morning cohort, call on Monday.');
      const [audit] = await ctx.db.query(
        `SELECT metadata FROM audit_logs WHERE action = 'registration.update_notes'`,
      );
      expect(audit.metadata).toBeNull();
      const cleared = await request(server)
        .put(`/api/admin/registrations/${id}/notes`)
        .set('Cookie', admin)
        .send({ notes: '' })
        .expect(200);
      expect(cleared.body.registration.internalNotes).toBeNull();
      await request(server)
        .put(`/api/admin/registrations/${id}/notes`)
        .set('Cookie', admin)
        .send({ notes: 'x'.repeat(2001) })
        .expect(400);
    });

    it('filters by track and search', async () => {
      await submit(valid).expect(201);
      await submit({
        ...valid,
        fullName: 'Patrick Habimana',
        email: 'patrick@example.com',
        academicInternship: true,
        internshipTrack: 'ICT',
      }).expect(201);
      const admin = await loginAsAdmin(server, ctx.mailer);
      const names = async (query: string) => {
        const res = await request(server)
          .get(`/api/admin/registrations${query}`)
          .set('Cookie', admin)
          .expect(200);
        return (res.body.registrations as { fullName: string }[]).map((row) => row.fullName);
      };
      expect(await names('?track=INTERN')).toEqual(['Patrick Habimana']);
      expect(await names('?track=TRAINEE')).toEqual(['Aline Uwase']);
      expect(await names('?q=habim')).toEqual(['Patrick Habimana']);
      expect(await names('?q=ALINE.UWASE@')).toEqual(['Aline Uwase']);
      // The phone is stored as +250788123456 but found as typed locally.
      expect((await names('?q=0788 123 456')).toSorted()).toEqual([
        'Aline Uwase',
        'Patrick Habimana',
      ]);
      expect((await names('?q=excel')).toSorted()).toEqual(['Aline Uwase', 'Patrick Habimana']);
      expect(await names('?q=%25')).toEqual([]);
    });

    it('shows the uploaded proof to admins, with its stored type', async () => {
      await submit(valid).attach('paymentProof', PNG, 'receipt.png').expect(201);
      const [row] = await ctx.db.query(`SELECT id FROM registrations`);
      const admin = await loginAsAdmin(server, ctx.mailer);
      const detail = await request(server)
        .get(`/api/admin/registrations/${row.id}`)
        .set('Cookie', admin)
        .expect(200);
      expect(detail.body.registration.files).toEqual({
        paymentProof: { contentType: 'image/png' },
        recommendationLetter: null,
      });
      const file = await request(server)
        .get(`/api/admin/registrations/${row.id}/files/paymentProof`)
        .set('Cookie', admin)
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect(file.headers['content-type']).toBe('image/png');
      expect(file.headers['cache-control']).toBe('private, no-store');
      expect(Buffer.compare(file.body as Buffer, PNG)).toBe(0);
      await request(server)
        .get(`/api/admin/registrations/${row.id}/files/recommendationLetter`)
        .set('Cookie', admin)
        .expect(404);
      await request(server)
        .get(`/api/admin/registrations/${row.id}/files/passport`)
        .set('Cookie', admin)
        .expect(404);
    });

    it('exports the registrations as CSV with the payment', async () => {
      const id = await registrationId();
      const admin = await loginAsAdmin(server, ctx.mailer);
      await ready(id, admin);
      const res = await request(server)
        .get('/api/admin/registrations/export?status=CONFIRMED')
        .set('Cookie', admin)
        .expect(200);
      expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(res.headers['content-disposition']).toBe('attachment; filename="registrations.csv"');
      const [header, row] = (res.text as string).replace('\uFEFF', '').split('\r\n');
      expect(header).toBe(
        'Submitted,Status,Track,Full name,Email,Phone,Programs,Member ID,Fee paid (RWF),Payment method,Payment reference,Paid on',
      );
      expect(row).toContain(',CONFIRMED,TRAINEE,Aline Uwase,aline.uwase@example.com,');
      expect(row).toContain(',5000,MTN_MOMO,MP261216.0812.K39104,2026-12-16');
      const none = await request(server)
        .get('/api/admin/registrations/export?status=CANCELLED')
        .set('Cookie', admin)
        .expect(200);
      expect((none.text as string).trim().split('\r\n')).toHaveLength(1);
    });
  });
});
