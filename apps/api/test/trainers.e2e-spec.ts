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

/** The temporary password in an invitation email. */
function passwordIn(text: string | undefined): string {
  const match = /Temporary password:?\s*(\S+)/.exec(text ?? '');
  if (!match?.[1]) throw new Error(`No password in: ${text}`);
  return match[1];
}

const walkIn = (email: string, slug = 'frontend-development') => ({
  fullName: 'Walk In Trainee',
  email,
  phone: '0788 555 123',
  programs: [{ slug, mode: 'ONSITE' }],
  academicInternship: false,
});

describe('Trainers and trainer assignment (e2e, SRD 5.2, FR-TRA-01..09, FR-ADM-14)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;
  let fd: string;
  let wd: string;

  const as = (cookies: string) => ({
    get: (url: string) => request(server).get(url).set('Cookie', cookies),
    post: (url: string, body: object = {}) =>
      request(server).post(url).set('Cookie', cookies).send(body),
    patch: (url: string, body: object = {}) =>
      request(server).patch(url).set('Cookie', cookies).send(body),
  });
  const programId = async (slug: string) =>
    (await ctx.db.query(`SELECT id FROM programs WHERE slug = $1`, [slug]))[0].id as string;
  const trainerOf = async (traineeEmail: string) =>
    (
      await ctx.db.query(
        `SELECT ta.trainer_id AS id FROM trainer_assignments ta
           JOIN enrolments e ON e.id = ta.enrolment_id
           JOIN trainee_profiles tp ON tp.id = e.trainee_profile_id
           JOIN users u ON u.id = tp.user_id WHERE u.email = $1`,
        [traineeEmail.toLowerCase()],
      )
    )[0]?.id as string | null | undefined;
  const invite = async (name: string, email: string, programIds: string[]) =>
    as(admin)
      .post('/api/admin/trainers', {
        name,
        email,
        subjects: programIds.map((id) => ({ programId: id, levelCode: null, track: null })),
      })
      .expect(201);
  const createWalkIn = async (email: string, slug?: string) =>
    (await as(admin).post('/api/admin/trainees', walkIn(email, slug)).expect(201)).body;
  /** Signs a trainer in at the staff login (password, then the emailed code). */
  const loginTrainer = (email: string) => loginAsAdmin(server, ctx.mailer, email);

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
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
    fd = await programId('frontend-development');
    wd = await programId('web-design');
  });

  describe('access', () => {
    const adminOnly: [string, string][] = [
      ['get', '/api/admin/trainers'],
      ['get', '/api/admin/trainers/subjects'],
      ['post', '/api/admin/trainers'],
      ['post', '/api/admin/trainer-assignments'],
      ['post', '/api/admin/trainers/00000000-0000-4000-8000-000000000000/deactivate'],
    ];
    const trainerOnly: [string, string][] = [
      ['get', '/api/trainer/people'],
      ['get', '/api/trainer/me'],
      ['patch', '/api/trainer/account'],
    ];
    const call = (method: string, url: string) =>
      (request(server) as unknown as Record<string, (u: string) => request.Test>)[method]!(url);

    it.each(adminOnly)('%s %s is for admins only', async (method, url) => {
      await call(method, url).expect(401);
      await createUser(ctx.db, Role.TRAINER, 'trainer@example.com');
      const trainer = await loginTrainer('trainer@example.com');
      await call(method, url).set('Cookie', trainer).send({}).expect(403);
    });

    it.each(trainerOnly)('%s %s is for trainers only', async (method, url) => {
      await call(method, url).expect(401);
      await call(method, url).set('Cookie', admin).send({}).expect(403);
      await createTrainee(ctx.db);
      const login = await request(server)
        .post('/api/auth/login/trainee')
        .send({ memberId: 'USH-2026-0001', password: PASSWORD })
        .expect(200);
      await call(method, url)
        .set('Cookie', cookiesFrom(login.headers['set-cookie']))
        .send({})
        .expect(403);
    });
  });

  it('invites a trainer, who signs in at the staff login and must change the password', async () => {
    const res = await invite('Jean Paul Habimana', 'Trainer@Example.com', [fd, wd]);
    expect(res.body.trainer).toMatchObject({
      name: 'Jean Paul Habimana',
      email: 'trainer@example.com',
      status: 'INVITED',
      activeCount: 0,
    });
    expect(res.body.trainer.subjects.map((s: { code: string }) => s.code)).toEqual(['FD', 'WD']);
    const mail = ctx.mailer.lastTo('trainer@example.com');
    expect(mail?.subject).toBe('Your Up Skills Hub trainer account');

    const step1 = await request(server)
      .post('/api/auth/login/admin')
      .send({ email: 'trainer@example.com', password: passwordIn(mail?.text) })
      .expect(200);
    const code = /\b(\d{6})\b/.exec(ctx.mailer.lastTo('trainer@example.com')?.subject ?? '')?.[1];
    const step2 = await request(server)
      .post('/api/auth/login/admin/verify')
      .send({ challengeId: step1.body.challenge.challengeId, code })
      .expect(200);
    expect(step2.body.user).toMatchObject({ role: Role.TRAINER, mustChangePassword: true });

    // The same email cannot be invited twice.
    await as(admin)
      .post('/api/admin/trainers', {
        name: 'Again',
        email: 'trainer@example.com',
        subjects: [{ programId: fd, levelCode: null, track: null }],
      })
      .expect(409);
  });

  it('assigns existing Unassigned people to a newly invited trainer', async () => {
    await createWalkIn('aline@example.com');
    expect(await trainerOf('aline@example.com')).toBeNull();
    const before = await as(admin).get('/api/admin/trainees?trainer=UNASSIGNED').expect(200);
    expect(before.body).toMatchObject({ total: 1, unassignedCount: 1 });

    ctx.mailer.sent.length = 0;
    const res = await invite('Jean Paul', 'trainer@example.com', [fd]);
    expect(res.body.assigned).toBe(1);
    expect(await trainerOf('aline@example.com')).toBe(res.body.trainer.id);
    expect(ctx.mailer.lastTo('aline@example.com')?.subject).toBe(
      'Your trainer for Frontend Development is now Jean Paul',
    );
    const after = await as(admin).get('/api/admin/trainees?trainer=UNASSIGNED').expect(200);
    expect(after.body).toMatchObject({ total: 0, unassignedCount: 0 });
    const overview = await as(admin).get('/api/admin/overview').expect(200);
    expect(overview.body.queue.unassignedTrainees).toBe(0);
  });

  it('suggests the trainer with the fewest active trainees when an account is created', async () => {
    const busy = (await invite('Busy Trainer', 'busy@example.com', [fd])).body.trainer.id;
    await createWalkIn('first@example.com');
    expect(await trainerOf('first@example.com')).toBe(busy);
    const free = (await invite('Free Trainer', 'free@example.com', [fd])).body.trainer.id;
    await createWalkIn('second@example.com');
    expect(await trainerOf('second@example.com')).toBe(free);

    const list = await as(admin).get(`/api/admin/trainees?trainer=${free}`).expect(200);
    expect(list.body.trainees).toHaveLength(1);
    expect(list.body.trainees[0].trainers[0]).toMatchObject({
      code: 'FD',
      trainer: { id: free, name: 'Free Trainer' },
    });
  });

  it('changes a trainer with a reason, keeps the history and emails everyone', async () => {
    const first = (await invite('First Trainer', 'first.trainer@example.com', [fd])).body.trainer
      .id;
    const second = (await invite('Second Trainer', 'second.trainer@example.com', [fd])).body.trainer
      .id;
    const created = await createWalkIn('aline@example.com');
    const detail = await as(admin).get(`/api/admin/trainees/${created.id}`).expect(200);
    const [assignment] = detail.body.trainee.assignments;
    expect(assignment.trainer.id).toBe(first);

    await as(admin)
      .post('/api/admin/trainer-assignments', {
        enrolmentIds: [assignment.enrolmentId],
        trainerId: second,
        reason: '',
      })
      .expect(400);

    ctx.mailer.sent.length = 0;
    const res = await as(admin)
      .post('/api/admin/trainer-assignments', {
        enrolmentIds: [assignment.enrolmentId],
        trainerId: second,
        reason: 'Trainer on leave',
      })
      .expect(200);
    expect(res.body.changed).toBe(1);
    expect(ctx.mailer.lastTo('first.trainer@example.com')?.subject).toContain(
      'moved to another trainer',
    );
    expect(ctx.mailer.lastTo('second.trainer@example.com')?.subject).toContain('assigned to you');
    expect(ctx.mailer.lastTo('aline@example.com')?.subject).toContain('is now Second Trainer');

    const after = await as(admin).get(`/api/admin/trainees/${created.id}`).expect(200);
    expect(after.body.trainee.assignments[0].trainer.id).toBe(second);
    expect(after.body.trainee.assignments[0].history[0]).toMatchObject({
      from: 'First Trainer',
      to: 'Second Trainer',
      reason: 'Trainer on leave',
      source: 'MANUAL',
    });
    const audits = await ctx.db.query(
      `SELECT count(*)::int AS n FROM audit_logs WHERE action = 'trainer.assign'`,
    );
    expect(audits[0].n).toBe(1);
  });

  it('bulk-assigns only within one program', async () => {
    const trainer = (await invite('Bulk Trainer', 'bulk@example.com', [fd, wd])).body.trainer.id;
    // Assigned automatically; make them Unassigned to test bulk assign.
    await ctx.db.query(`UPDATE trainer_assignments SET trainer_id = NULL`);
    const a = await createWalkIn('a@example.com');
    const b = await createWalkIn('b@example.com', 'web-design');
    await ctx.db.query(`UPDATE trainer_assignments SET trainer_id = NULL`);
    const enrolmentOf = async (id: string) =>
      (await as(admin).get(`/api/admin/trainees/${id}`).expect(200)).body.trainee.assignments[0]
        .enrolmentId as string;
    const [ea, eb] = [await enrolmentOf(a.id), await enrolmentOf(b.id)];
    await as(admin)
      .post('/api/admin/trainer-assignments', {
        enrolmentIds: [ea, eb],
        trainerId: trainer,
        reason: 'Bulk',
      })
      .expect(400);
  });

  it('makes a deactivated trainer’s people Unassigned (FR-TRA-08)', async () => {
    const trainer = (await invite('Leaving Trainer', 'leaving@example.com', [fd])).body.trainer.id;
    await createWalkIn('aline@example.com');
    expect(await trainerOf('aline@example.com')).toBe(trainer);
    const res = await as(admin).post(`/api/admin/trainers/${trainer}/deactivate`).expect(200);
    expect(res.body).toMatchObject({ unassigned: 1, trainer: { status: 'DEACTIVATED' } });
    expect(await trainerOf('aline@example.com')).toBeNull();
    const list = await as(admin).get('/api/admin/trainees').expect(200);
    expect(list.body.unassignedCount).toBe(1);
  });

  it('shows a trainer only their own people, without contact details (FR-TRA-09)', async () => {
    await invite('Frontend Trainer', 'fd.trainer@example.com', [fd]);
    await invite('Design Trainer', 'wd.trainer@example.com', [wd]);
    await createWalkIn('aline@example.com');
    await createWalkIn('eric@example.com', 'web-design');
    await ctx.db.query(`UPDATE users SET must_change_password = false WHERE role = 'TRAINER'`);
    // The invitation passwords are random: give them the test password.
    await ctx.db.query(
      `UPDATE users SET password_hash = (SELECT password_hash FROM users WHERE email = 'admin@example.com') WHERE role = 'TRAINER'`,
    );
    const trainer = await loginTrainer('fd.trainer@example.com');
    const people = await as(trainer).get('/api/trainer/people').expect(200);
    expect(people.body.people).toHaveLength(1);
    expect(people.body.people[0]).toMatchObject({ fullName: 'Walk In Trainee', code: 'FD' });
    expect(JSON.stringify(people.body)).not.toContain('@example.com');
    expect(JSON.stringify(people.body)).not.toContain('0788');
    const me = await as(trainer).get('/api/trainer/me').expect(200);
    expect(me.body).toMatchObject({ name: 'Frontend Trainer', activeCount: 1 });
  });
});
