import request from 'supertest';
import { type App } from 'supertest/types';
import { createTestApp, resetDatabase, seedPrograms, type TestApp } from './test-app';

describe('Programs (e2e, FR-CRS-01..03, FR-CRD-01)', () => {
  let ctx: TestApp;
  let server: App;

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
  });

  it('lists the whole catalogue publicly, in guide order, with fees and how they are paid', async () => {
    const res = await request(server).get('/api/programs').expect(200);
    const programs = res.body.programs as {
      number: number;
      kind: string;
      slug: string;
      fee?: number | null;
      paymentFrequency?: string;
    }[];
    expect(programs).toHaveLength(42);
    expect(programs.map((p) => p.number)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
    expect(programs.at(-1)).toMatchObject({ kind: 'INTERNSHIP', slug: 'academic-internship' });
    expect(programs.find((p) => p.slug === 'software-engineering')).toMatchObject({
      fee: 70000,
      paymentFrequency: 'MONTHLY',
    });
    expect(programs.find((p) => p.slug === 'english-exam-preparation')).toMatchObject({
      fee: 70000,
      paymentFrequency: 'ONCE',
    });
  });

  it('returns one program with its options, and 404 for an unknown slug', async () => {
    const res = await request(server).get('/api/programs/english-french-a1-a2').expect(200);
    expect(res.body.program.options).toMatchObject({ kind: 'LEVELS' });
    expect(res.body.program.options.items[0]).toEqual({
      slug: 'english-a1',
      label: 'English A1',
      code: 'EN',
    });
    const missing = await request(server).get('/api/programs/cooking').expect(404);
    expect(missing.body.code).toBe('NOT_FOUND');
  });

  it('hides unpublished programs (FR-CRS-03)', async () => {
    await ctx.db.query(`UPDATE programs SET is_published = false WHERE slug = 'web-design'`);
    const list = await request(server).get('/api/programs').expect(200);
    expect(list.body.programs).toHaveLength(41);
    await request(server).get('/api/programs/web-design').expect(404);
  });
});
