import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { latestEmail } from './mailpit';

/*
 * E2 My Jobs (FR-EMP-02, FR-EMP-03) and M2 Hire Now for employers
 * (FR-PRF-03), on the test database. A new employer pays (simulated) for two
 * tasks; the admin approves one. The employer sees the tabs and counts,
 * cancels the task still waiting for approval (fee refunded), then invites a
 * public trainee to the open task from their profile. Admin sign-in codes are
 * per account, so this runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const NAVIGATION = { timeout: 20_000 };
const tag = Array.from({ length: 6 }, () =>
  String.fromCharCode(97 + Math.floor(Math.random() * 26)),
).join('');
const titles = { open: `E2 Website ${tag}`, waiting: `E2 Logo ${tag}` };
const TRAINEE = `Invitee ${tag[0]!.toUpperCase()}${tag.slice(1)}`;
const TRAINEE_EMAIL = `invitee-${tag}@example.com`;
/** A 1×1 PNG: a public profile needs a photo. */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);

async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function fitsPhone(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** Posts a task and pays its fee by simulated MTN MoMo; returns its id. */
async function postAndPay(employer: APIRequestContext, title: string, skillIds: string[]) {
  const created = await employer.post('/api/employer/tasks', {
    multipart: {
      data: JSON.stringify({
        title,
        description: 'An automated E2 task with enough words to pass the description check.',
        skillIds,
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
  expect(started.status()).toBe(201);
  const { payment } = (await started.json()) as { payment: { id: string } };
  expect(
    (
      await employer.post(`/api/employer/payments/${payment.id}/simulate`, {
        data: { answer: 'APPROVE' },
      })
    ).status(),
  ).toBe(200);
  return task.id;
}

/** The admin creates a trainee, who signs in and makes their profile public; returns the slug. */
async function publicTrainee(page: Page, admin: APIRequestContext, baseURL: string) {
  const since = Date.now();
  const created = await admin.post('/api/admin/trainees', {
    data: {
      fullName: TRAINEE,
      phone: '0788 123 459',
      programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
      academicInternship: false,
      email: TRAINEE_EMAIL,
    },
  });
  expect(created.status()).toBe(201);
  const { memberId } = (await created.json()) as { memberId: string };
  const password = /Temporary password: (\S+)/.exec(
    await latestEmail(page, TRAINEE_EMAIL, since),
  )![1]!;
  const trainee = await request.newContext({ baseURL });
  expect(
    (await trainee.post('/api/auth/login/trainee', { data: { memberId, password } })).status(),
  ).toBe(200);
  expect(
    (
      await trainee.post('/api/auth/password', { data: { newPassword: 'InviteeTest2026' } })
    ).status(),
  ).toBe(200);
  expect(
    (
      await trainee.put('/api/trainee/profile/photo', {
        multipart: { photo: { name: 'me.png', mimeType: 'image/png', buffer: PNG } },
      })
    ).status(),
  ).toBe(200);
  const { skills } = (await (await trainee.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const react = skills.find((skill) => skill.name === 'React')!;
  expect(
    (
      await trainee.put('/api/trainee/profile/skills', {
        data: { skills: [{ skillId: react.id, level: 'ADVANCED' }] },
      })
    ).status(),
  ).toBe(200);
  const saved = await trainee.put('/api/trainee/profile', {
    data: {
      headline: 'React developer',
      bio: 'I build storefronts and dashboards for Kigali businesses.',
      district: 'GASABO',
      showPublicly: true,
    },
  });
  expect(saved.status()).toBe(200);
  const { profile } = (await saved.json()) as { profile: { slug: string; isPublic: boolean } };
  expect(profile.isPublic).toBe(true);
  await trainee.dispose();
  return profile.slug;
}

test('an employer tracks their tasks, cancels one and invites a trainee to another', async ({
  page,
  baseURL,
}) => {
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  const slug = await publicTrainee(page, admin, baseURL!);

  // Signs the page in as a new, approved employer, who pays for two tasks.
  await signInAsNewEmployer(page, { name: `E2 Employer ${tag}`, email: `e2-${tag}@example.com` });
  const { skills } = (await (await page.request.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const skillIds = [skills.find((skill) => skill.name === 'React')!.id];
  const openId = await postAndPay(page.request, titles.open, skillIds);
  await postAndPay(page.request, titles.waiting, skillIds);
  expect((await admin.post(`/api/admin/tasks/${openId}/approve`)).status()).toBe(200);

  // E2: from the dashboard's My Jobs link, with counts on the tabs.
  await page.goto('/employer/jobs');
  await expect(page.getByRole('heading', { level: 1, name: 'My Jobs' })).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Tasks by status' });
  await expect(tabs.getByRole('link', { name: /^All\s*2$/ })).toBeVisible();
  await expect(tabs.getByRole('link', { name: /^Open\s*1$/ })).toBeVisible();
  await expect(tabs.getByRole('link', { name: /^Pending approval\s*1$/ })).toBeVisible();
  const table = page.getByRole('table', { name: 'Your tasks' });
  const openRow = table.getByRole('row').filter({ hasText: titles.open });
  await expect(openRow.getByText('Open', { exact: true })).toBeVisible();
  await expect(openRow.getByText('0', { exact: true })).toBeVisible();
  await expect(openRow.getByText('300,000 RWF')).toBeVisible();
  await shot(page, 'e2-my-jobs');
  await fitsPhone(page);

  // Every task opens its page, even while an admin is still reviewing it.
  await table.getByRole('link', { name: titles.waiting }).click();
  await expect(page.getByRole('heading', { level: 1, name: titles.waiting })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByText('An admin is reviewing your task.', { exact: false })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'My Jobs' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'My Jobs' })).toBeVisible(NAVIGATION);

  // Cancel the task still waiting for approval: its fee is refunded.
  await tabs.getByRole('link', { name: /^Pending approval/ }).click();
  await expect(page).toHaveURL(/tab=pending-approval/, NAVIGATION);
  await table.getByRole('button', { name: `Actions for ${titles.waiting}` }).click();
  await page.getByRole('menuitem', { name: 'Cancel task' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/refunded in full \(simulated/)).toBeVisible();
  await shot(page, 'e2-cancel-dialog');
  await dialog.getByRole('button', { name: 'Cancel task' }).click();
  await expect(
    page.getByText(`“${titles.waiting}” is cancelled and the posting fee was refunded.`),
  ).toBeVisible(NAVIGATION);
  await expect(tabs.getByRole('link', { name: /^Closed\s*1$/ })).toBeVisible(NAVIGATION);
  await tabs.getByRole('link', { name: /^Closed/ }).click();
  await expect(
    table.getByRole('row').filter({ hasText: titles.waiting }).getByText('Cancelled'),
  ).toBeVisible(NAVIGATION);

  // M2 Hire Now: invite the trainee to the open task; they get an email.
  await page.goto(`/talent/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name: TRAINEE })).toBeVisible();
  await page.getByRole('button', { name: 'Hire Now' }).first().click();
  const hire = page.getByRole('dialog', { name: `Invite ${TRAINEE.split(' ')[0]} to a task` });
  await expect(hire.getByLabel(new RegExp(titles.open))).toBeEnabled();
  await expect(hire.getByText(titles.waiting)).toHaveCount(0);
  await shot(page, 'm2-hire-now-dialog');
  await hire.getByLabel(new RegExp(titles.open)).check();
  const since = Date.now();
  await hire.getByRole('button', { name: 'Send invitation' }).click();
  await expect(hire.getByText(`a link to “${titles.open}”`)).toBeVisible(NAVIGATION);
  expect(await latestEmail(page, TRAINEE_EMAIL, since, 'invited you to apply')).toContain(
    titles.open,
  );

  // Opening Hire Now again shows the task as already invited.
  await hire.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Hire Now' }).first().click();
  await expect(hire.getByLabel(new RegExp(titles.open))).toBeDisabled();
  await expect(hire.getByText(/Already invited/)).toBeVisible();

  await admin.dispose();
});
