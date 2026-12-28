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
  seedSiteContent,
  type TestApp,
} from './test-app';

const PDF = Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);

const PROGRAM = {
  name: 'Mobile Apps with Flutter',
  slug: 'mobile-apps-flutter',
  code: 'MAF',
  category: 'SOFTWARE_DEVELOPMENT',
  icon: 'code',
  shortDescription: 'Build Android and iOS apps.',
  overview: 'A practical program.',
  level: 'Beginner',
  toBeConfirmed: false,
  fee: 75_000,
  paymentFrequency: 'MONTHLY',
  duration: { value: 3, unit: 'MONTHS' },
  modes: ['ONSITE', 'ONLINE'],
  schedule: [{ mode: 'ONSITE', days: 'Mon–Fri', time: '9:00–12:00', location: 'Remera' }],
  startAnytime: true,
  skillsLearned: ['Dart', '', 'Flutter'],
  jobs: ['Mobile Developer'],
  tools: ['Android Studio'],
  businessIdeas: [],
  requirements: ['A laptop'],
  faqs: [],
  options: null,
};

describe('AD5 programs (e2e, FR-ADM-03)', () => {
  let ctx: TestApp;
  let server: App;
  let admin: string;

  const audits = async (action: string) =>
    (await ctx.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = $1`, [action]))[0]
      .n as number;
  const call = (method: 'get' | 'post' | 'put' | 'delete', url: string, body?: object) => {
    const req = request(server)[method](url).set('Cookie', admin);
    return body ? req.send(body) : req;
  };
  const programId = async (slug: string) =>
    (await ctx.db.query(`SELECT id FROM programs WHERE slug = $1`, [slug]))[0].id as string;
  const enrol = async (id: string, extra: { optionId?: string; stage?: number } = {}) => {
    const user = await createTrainee(ctx.db, { memberId: `USH-2026-${Date.now() % 10000}` });
    const [profile] = await ctx.db.query(`SELECT id FROM trainee_profiles WHERE user_id = $1`, [
      user.id,
    ]);
    await ctx.db.query(
      `INSERT INTO enrolments (trainee_profile_id, program_id, program_option_id, stage)
       VALUES ($1, $2, $3, $4)`,
      [profile.id, id, extra.optionId ?? null, extra.stage ?? null],
    );
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer();
  });

  afterAll(async () => {
    await resetDatabase(ctx.db);
    await seedPrograms(ctx.db);
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedPrograms(ctx.db);
    await seedSiteContent(ctx.db);
    await createUser(ctx.db, Role.ADMIN, 'admin@example.com');
    admin = await loginAsAdmin(server, ctx.mailer);
  });

  describe('access', () => {
    const ID = '00000000-0000-4000-8000-000000000000';
    const endpoints: [string, string][] = [
      ['get', '/api/admin/programs'],
      ['post', '/api/admin/programs'],
      ['get', '/api/admin/programs/internship'],
      ['put', '/api/admin/programs/internship'],
      ['get', `/api/admin/programs/${ID}`],
      ['put', `/api/admin/programs/${ID}`],
      ['post', `/api/admin/programs/${ID}/duplicate`],
      ['put', `/api/admin/programs/${ID}/visibility`],
      ['post', `/api/admin/programs/${ID}/move`],
      ['delete', `/api/admin/programs/${ID}`],
      ['put', `/api/admin/programs/${ID}/outline`],
      ['delete', `/api/admin/programs/${ID}/outline`],
      ['put', `/api/admin/programs/${ID}/image`],
    ];

    it.each(endpoints)('%s %s needs a signed-in admin', async (method, url) => {
      const send = (r: unknown) => (r as Record<string, (u: string) => request.Test>)[method]!(url);
      await send(request(server)).expect(401);
      await createUser(ctx.db, Role.EMPLOYER, 'hr@example.com');
      const login = await request(server)
        .post('/api/auth/login/employer')
        .send({ email: 'hr@example.com', password: PASSWORD })
        .expect(200);
      await send(request(server))
        .set('Cookie', cookiesFrom(login.headers['set-cookie']))
        .expect(403);
    });
  });

  it('lists every program in order with enrolment counts', async () => {
    await enrol(await programId('frontend-development'));
    const { body } = await call('get', '/api/admin/programs').expect(200);
    expect(body.programs).toHaveLength(42);
    const frontend = body.programs.find((p: { slug: string }) => p.slug === 'frontend-development');
    expect(frontend).toMatchObject({ enrolled: 1, deletable: false, published: true });
    // FR-ID-06: where IDs take their code from the level or area instead.
    const codes = (slug: string) =>
      body.programs.find((p: { slug: string }) => p.slug === slug) as {
        code: string | null;
        levelCodes: string[];
      };
    expect(codes('frontend-development')).toMatchObject({ code: 'FD', levelCodes: [] });
    expect(codes('english-french-a1-a2')).toMatchObject({ code: null, levelCodes: ['EN', 'FR'] });
    expect(codes('academic-internship')).toMatchObject({
      code: null,
      levelCodes: ['ICT', 'BM', 'OF'],
    });
  });

  it('adds a hidden program, publishes it (locking the slug) and shows it publicly', async () => {
    const created = await call('post', '/api/admin/programs', PROGRAM).expect(201);
    const program = created.body.program;
    expect(program).toMatchObject({
      published: false,
      slugLocked: false,
      number: 43,
      skillsLearned: ['Dart', 'Flutter'],
    });
    await request(server).get('/api/programs/mobile-apps-flutter').expect(404);

    // The slug can change while it has never been published.
    const renamed = await call('put', `/api/admin/programs/${program.id}`, {
      ...PROGRAM,
      slug: 'flutter-mobile-apps',
    }).expect(200);
    expect(renamed.body.program.slug).toBe('flutter-mobile-apps');

    await call('put', `/api/admin/programs/${program.id}/visibility`, { visible: true }).expect(
      200,
    );
    await request(server).get('/api/programs/flutter-mobile-apps').expect(200);

    const locked = await call('put', `/api/admin/programs/${program.id}`, {
      ...PROGRAM,
      slug: 'another-address',
    }).expect(200);
    expect(locked.body.program).toMatchObject({ slug: 'flutter-mobile-apps', slugLocked: true });
    expect(await audits('program.publish')).toBe(1);
  });

  it('makes a code from the name when none is typed (FR-ID-06)', async () => {
    const made = await call('post', '/api/admin/programs', { ...PROGRAM, code: null }).expect(201);
    expect(made.body.program.code).toBe('MAF');
    // The same name again: MAF is taken, so the next one.
    const next = await call('post', '/api/admin/programs', {
      ...PROGRAM,
      slug: 'mobile-apps-flutter-2',
      code: null,
    }).expect(201);
    expect(next.body.program.code).toBe('MOA');
    // Clearing the code on an unused program makes a fresh one.
    const cleared = await call('put', `/api/admin/programs/${made.body.program.id}`, {
      ...PROGRAM,
      code: null,
    }).expect(200);
    expect(cleared.body.program.code).toBe('MAF');
  });

  it('keeps program codes unique and fixes one once a Trainee ID uses it (FR-ID-06)', async () => {
    const taken = await call('post', '/api/admin/programs', { ...PROGRAM, code: 'fd' }).expect(409);
    expect(taken.body.code).toBe('PROGRAM_CODE_TAKEN');
    expect(taken.body.message).toBe('FD is already used by Frontend Development.');
    const area = await call('post', '/api/admin/programs', { ...PROGRAM, code: 'ICT' }).expect(409);
    expect(area.body.message).toBe('ICT is already used by an internship area.');
    const level = await call('post', '/api/admin/programs', { ...PROGRAM, code: 'EN' }).expect(409);
    expect(level.body.message).toContain('EN is already used by');

    const created = (await call('post', '/api/admin/programs', PROGRAM).expect(201)).body.program;
    expect(created).toMatchObject({ code: 'MAF', codeLocked: false });
    const renamed = await call('put', `/api/admin/programs/${created.id}`, {
      ...PROGRAM,
      code: 'MAP',
    }).expect(200);
    expect(renamed.body.program.code).toBe('MAP');

    await createTrainee(ctx.db, { memberId: 'USH-2026-TRA-MAP-0001' });
    const locked = await call('put', `/api/admin/programs/${created.id}`, {
      ...PROGRAM,
      code: 'MAX',
    }).expect(200);
    expect(locked.body.program).toMatchObject({ code: 'MAP', codeLocked: true });
    const list = (await call('get', '/api/admin/programs').expect(200)).body.programs;
    expect(list.find((p: { id: string }) => p.id === created.id).code).toBe('MAP');
  });

  it('refuses a slug another program uses, and a missing fee', async () => {
    const taken = await call('post', '/api/admin/programs', {
      ...PROGRAM,
      slug: 'frontend-development',
    }).expect(400);
    expect(JSON.stringify(taken.body.details)).toContain('slug');
    await call('post', '/api/admin/programs', { ...PROGRAM, fee: null }).expect(400);
    await call('post', '/api/admin/programs', {
      ...PROGRAM,
      fee: null,
      duration: null,
      toBeConfirmed: true,
    }).expect(201);
  });

  it('duplicates a program as a hidden copy with its options', async () => {
    const id = await programId('english-french-a1-a2');
    const { body } = await call('post', `/api/admin/programs/${id}/duplicate`).expect(201);
    expect(body.program).toMatchObject({
      slug: 'english-french-a1-a2-copy',
      published: false,
      name: expect.stringContaining('(copy)'),
    });
    expect(body.program.options.items).toHaveLength(4);
    // Every level has its own code (EN, FR), so the copy needs none.
    expect(body.program.code).toBeNull();
    const again = await call('post', `/api/admin/programs/${id}/duplicate`).expect(201);
    expect(again.body.program.slug).toBe('english-french-a1-a2-copy-2');

    // Any other copy gets the next free code for its name (WD is taken).
    const web = await programId('web-design');
    const copy = await call('post', `/api/admin/programs/${web}/duplicate`).expect(201);
    expect(copy.body.program.code).toBe('WED');
  });

  it('moves a program within its category only', async () => {
    const list = (await call('get', '/api/admin/programs').expect(200)).body.programs as {
      id: string;
      category: string;
    }[];
    const software = list.filter((p) => p.category === 'SOFTWARE_DEVELOPMENT');
    const moved = await call('post', `/api/admin/programs/${software[1]!.id}/move`, {
      direction: 'UP',
    }).expect(200);
    const after = moved.body.programs.filter(
      (p: { category: string }) => p.category === 'SOFTWARE_DEVELOPMENT',
    );
    expect(after.slice(0, 2).map((p: { id: string }) => p.id)).toEqual([
      software[1]!.id,
      software[0]!.id,
    ]);
    // The first program of a category stays first: its neighbour above is in another one.
    const cloud = list.filter((p) => p.category === 'CLOUD_DEVOPS');
    const unchanged = await call('post', `/api/admin/programs/${cloud[0]!.id}/move`, {
      direction: 'UP',
    }).expect(200);
    expect(
      unchanged.body.programs.filter((p: { category: string }) => p.category === 'CLOUD_DEVOPS')[0]
        .id,
    ).toBe(cloud[0]!.id);
  });

  it('deletes only programs nobody registered for', async () => {
    const used = await programId('frontend-development');
    await enrol(used);
    await call('delete', `/api/admin/programs/${used}`).expect(409);

    const created = (await call('post', '/api/admin/programs', PROGRAM).expect(201)).body.program;
    await call('delete', `/api/admin/programs/${created.id}`).expect(200);
    await call('get', `/api/admin/programs/${created.id}`).expect(404);
    expect(await audits('program.delete')).toBe(1);
  });

  it('adds, renames and hides options; an option in use can be hidden but not removed', async () => {
    const id = await programId('english-french-a1-a2');
    const program = (await call('get', `/api/admin/programs/${id}`).expect(200)).body.program;
    const [first, ...rest] = program.options.items;
    await enrol(id, { optionId: first.id });

    const input = (items: object[]) => ({
      ...PROGRAM,
      name: program.name,
      slug: program.slug,
      code: null,
      category: program.category,
      options: { kind: 'LEVELS', items },
    });
    const removing = await call(
      'put',
      `/api/admin/programs/${id}`,
      input(
        rest.map((o: { id: string; label: string; code: string }) => ({ ...o, visible: true })),
      ),
    ).expect(400);
    expect(removing.body.message).toContain('Hide it instead');

    const saved = await call(
      'put',
      `/api/admin/programs/${id}`,
      input([
        { id: first.id, label: 'English A1 (Beginner)', code: 'EN', visible: false },
        ...rest.map((o: { id: string; label: string; code: string }) => ({
          id: o.id,
          label: o.label,
          code: o.code,
          visible: true,
        })),
        { id: null, label: 'Kinyarwanda A1', code: 'KIN', visible: true },
      ]),
    ).expect(200);
    const items = saved.body.program.options.items;
    expect(items[0]).toMatchObject({ label: 'English A1 (Beginner)', visible: false, inUse: true });
    expect(items.at(-1)).toMatchObject({ slug: 'english-french-a1-a2-kinyarwanda-a1' });

    const publicView = (await request(server).get(`/api/programs/${program.slug}`).expect(200)).body
      .program;
    expect(publicView.options.items.map((o: { label: string }) => o.label)).not.toContain(
      'English A1 (Beginner)',
    );
  });

  it('uploads an outline PDF, downloads it and removes it', async () => {
    const id = await programId('frontend-development');
    await call('put', `/api/admin/programs/${id}/outline`)
      .attach('outline', PNG, { filename: 'fake.pdf', contentType: 'application/pdf' })
      .expect(400);
    const { body } = await call('put', `/api/admin/programs/${id}/outline`)
      .attach('outline', PDF, { filename: 'frontend outline.pdf', contentType: 'application/pdf' })
      .expect(200);
    expect(body.program.outline).toMatchObject({ name: 'frontend outline.pdf', size: PDF.length });

    const file = await request(server).get(body.program.outline.url).expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['content-disposition']).toContain('attachment');
    expect(
      (await request(server).get('/api/programs/frontend-development')).body.program.outlinePdfUrl,
    ).toBe(body.program.outline.url);

    const removed = await call('delete', `/api/admin/programs/${id}/outline`).expect(200);
    expect(removed.body.program.outline).toBeNull();
  });

  describe('Academic Internship', () => {
    const input = async () => {
      const { internship } = (await call('get', '/api/admin/programs/internship').expect(200)).body;
      return {
        name: internship.name,
        shortDescription: internship.shortDescription,
        durationNote: internship.durationNote,
        levels: internship.levels,
        intro: internship.intro,
        steps: internship.steps,
        areas: internship.areas,
      };
    };

    it('saves levels, stages and areas, and the public site shows them', async () => {
      const current = await input();
      const saved = await call('put', '/api/admin/programs/internship', {
        ...current,
        intro: 'Real projects with real mentors.',
        levels: current.levels.map((level: { mentorshipFee: number }, index: number) =>
          index === 0 ? { ...level, mentorshipFee: 55_000 } : level,
        ),
        steps: [...current.steps, { title: 'Alumni', text: 'Stay in touch.' }],
      }).expect(200);
      expect(saved.body.internship.steps.at(-1).title).toBe('Alumni');

      const content = (await request(server).get('/api/site-content').expect(200)).body.content;
      expect(content.internship.intro).toBe('Real projects with real mentors.');
      const program = (await request(server).get('/api/programs').expect(200)).body.programs.find(
        (p: { kind: string }) => p.kind === 'INTERNSHIP',
      );
      expect(program.levels[0].mentorshipFee).toBe(55_000);
      expect(await audits('internship.update')).toBe(1);
    });

    it('keeps at least as many stages as the furthest intern has reached', async () => {
      const current = await input();
      const internshipId = (
        await ctx.db.query(`SELECT id FROM programs WHERE kind = 'INTERNSHIP'`)
      )[0].id;
      await enrol(internshipId, { stage: 5 });
      expect(
        (await call('get', '/api/admin/programs/internship').expect(200)).body.internship
          .highestStage,
      ).toBe(5);
      const refused = await call('put', '/api/admin/programs/internship', {
        ...current,
        steps: current.steps.slice(0, 4),
      }).expect(400);
      expect(refused.body.message).toContain('stage 5');
    });
  });
});
