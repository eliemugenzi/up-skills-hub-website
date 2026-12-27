import { type APIRequestContext, type Browser, expect, type Page, request } from '@playwright/test';
import { latestEmail } from './mailpit';

/* Shared by the marketplace flows (hiring, messages): live tasks and applying trainees. */

export const COVER =
  'I built five responsive company sites with React and Tailwind, and I can deliver yours in a week.';

export async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

export async function fitsPhone(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** Posts a task, pays (simulated) and has the admin approve it; returns its id. */
export async function liveTask(
  employer: APIRequestContext,
  admin: APIRequestContext,
  title: string,
) {
  const { skills } = (await (await employer.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const created = await employer.post('/api/employer/tasks', {
    multipart: {
      data: JSON.stringify({
        title,
        description:
          'An automated marketplace task with enough words to pass the description check.',
        skillIds: [skills.find((skill) => skill.name === 'React')!.id],
        budgetRwf: 300_000,
        deadlineKind: 'DAYS',
        deadlineDays: 14,
        deadlineDate: null,
        keepAttachments: [],
      }),
    },
  });
  expect(created.status()).toBe(201);
  const { task } = (await created.json()) as { task: { id: string } };
  const started = await employer.post(`/api/employer/tasks/${task.id}/payments`, {
    data: { method: 'MTN_MOMO', phone: '0788412905' },
  });
  const { payment } = (await started.json()) as { payment: { id: string } };
  expect(
    (
      await employer.post(`/api/employer/payments/${payment.id}/simulate`, {
        data: { answer: 'APPROVE' },
      })
    ).status(),
  ).toBe(200);
  expect((await admin.post(`/api/admin/tasks/${task.id}/approve`)).status()).toBe(200);
  return task.id;
}

/** The admin creates a trainee, who sets a password and applies; returns a signed-in page. */
export async function applyingTrainee(
  browser: Browser,
  page: Page,
  admin: APIRequestContext,
  baseURL: string,
  person: { name: string; email: string },
  taskId: string,
  price: number,
) {
  const since = Date.now();
  const created = await admin.post('/api/admin/trainees', {
    data: {
      fullName: person.name,
      phone: '0788 123 460',
      programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
      academicInternship: false,
      email: person.email,
    },
  });
  expect(created.status()).toBe(201);
  const { memberId } = (await created.json()) as { memberId: string };
  const password = /Temporary password: (\S+)/.exec(
    await latestEmail(page, person.email, since),
  )![1]!;
  const api = await request.newContext({ baseURL });
  expect(
    (await api.post('/api/auth/login/trainee', { data: { memberId, password } })).status(),
  ).toBe(200);
  expect(
    (await api.post('/api/auth/password', { data: { newPassword: 'HiringTest2026' } })).status(),
  ).toBe(200);
  expect(
    (
      await api.post(`/api/trainee/jobs/${taskId}/application`, {
        data: { coverMessage: COVER, proposedPriceRwf: price, deliveryDays: 7 },
      })
    ).status(),
  ).toBe(201);
  const context = await browser.newContext({ baseURL, storageState: await api.storageState() });
  await api.dispose();
  return context.newPage();
}
