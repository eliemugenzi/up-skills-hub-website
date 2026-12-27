import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  request,
  test,
} from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { latestEmail } from './mailpit';

/*
 * E3 Applicants and T3 My jobs (FR-EMP-03, FR-HIR-01, FR-TRN-04, FR-TRN-05,
 * FR-HIR-04), on the test database. A new employer's task goes live and two
 * new trainees apply. The employer opens Applicants from the sidebar,
 * shortlists one, declines the other and hires the first with an agreed
 * budget. The hired trainee sees the task as active and marks the work done;
 * the other sees "Not selected". Admin sign-in codes are per account, so this
 * runs once, on desktop.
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
const TITLE = `E3 Website ${tag}`;
const cap = (word: string) => `${word[0]!.toUpperCase()}${word.slice(1)}`;
const people = {
  chosen: { name: `Chosen ${cap(tag)}`, email: `chosen-${tag}@example.com` },
  passed: { name: `Passed ${cap(tag)}`, email: `passed-${tag}@example.com` },
};
const COVER =
  'I built five responsive company sites with React and Tailwind, and I can deliver yours in a week.';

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

/** Posts a task, pays (simulated) and has the admin approve it; returns its id. */
async function liveTask(employer: APIRequestContext, admin: APIRequestContext) {
  const { skills } = (await (await employer.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const created = await employer.post('/api/employer/tasks', {
    multipart: {
      data: JSON.stringify({
        title: TITLE,
        description: 'An automated E3 task with enough words to pass the description check.',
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
async function applyingTrainee(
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

test('an employer reviews applicants and hires one, who marks the work done', async ({
  page,
  browser,
  baseURL,
}) => {
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  await signInAsNewEmployer(page, { name: `E3 Employer ${tag}`, email: `e3-${tag}@example.com` });
  const taskId = await liveTask(page.request, admin);
  const chosen = await applyingTrainee(
    browser,
    page,
    admin,
    baseURL!,
    people.chosen,
    taskId,
    280_000,
  );
  const passed = await applyingTrainee(
    browser,
    page,
    admin,
    baseURL!,
    people.passed,
    taskId,
    250_000,
  );

  // The sidebar's Applicants shows the live task with two to review.
  await page.goto('/employer');
  await page
    .getByRole('navigation', { name: 'Dashboard' })
    .getByRole('link', { name: /^Applicants/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Applicants' })).toBeVisible(NAVIGATION);
  await page.getByRole('link', { name: new RegExp(TITLE) }).click();

  // E3: both applicants, newest-first ties; the first one is open on the right.
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(TITLE) })).toBeVisible(
    NAVIGATION,
  );
  const list = page.getByRole('list', { name: 'Applicants' });
  await expect(list.getByRole('article')).toHaveCount(2);
  await expect(page.getByText('New talent · 0 tasks').first()).toBeVisible();
  await shot(page, 'e3-applicants');
  await fitsPhone(page);

  // Shortlist the chosen one; the Shortlisted tab counts them.
  await list.getByRole('button', { name: `Shortlist ${people.chosen.name}` }).click();
  const tabs = page.getByRole('navigation', { name: 'Filter applicants' });
  await expect(tabs.getByRole('link', { name: /^Shortlisted\s*1$/ })).toBeVisible(NAVIGATION);

  // Open and decline the other one.
  await list.getByRole('link', { name: people.passed.name }).click();
  const panel = page.getByRole('region', { name: people.passed.name });
  await expect(panel.getByText(COVER)).toBeVisible(NAVIGATION);
  await expect(panel.getByText('250,000 RWF · 7 days')).toBeVisible();
  await panel.getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByText(`${people.passed.name} was declined.`)).toBeVisible(NAVIGATION);
  await expect(tabs.getByRole('link', { name: /^Declined\s*1$/ })).toBeVisible(NAVIGATION);

  // Hire the chosen one: the dialog starts from their price.
  await list.getByRole('link', { name: people.chosen.name }).click();
  const chosenPanel = page.getByRole('region', { name: people.chosen.name });
  await chosenPanel.getByRole('button', { name: `Hire ${cap('chosen')}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Agreed budget')).toHaveValue('280000');
  await expect(dialog.getByLabel('Delivery time')).toHaveValue('7');
  await expect(dialog.getByText('tell the other applicant the task is filled')).toBeVisible();
  await shot(page, 'e3-hire-dialog');
  await dialog.getByLabel('Agreed budget').fill('290,000');
  const since = Date.now();
  await dialog.getByRole('button', { name: 'Confirm hire' }).click();
  await expect(page.getByText(`You hired ${people.chosen.name}`).first()).toBeVisible(NAVIGATION);
  await expect(page.getByText(/You hired .* · 290,000 RWF · due/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Hire / })).toHaveCount(0);
  expect(await latestEmail(page, people.chosen.email, since, "You're hired")).toContain(TITLE);
  expect(await latestEmail(page, people.passed.email, since, 'Task filled')).toContain(TITLE);
  await shot(page, 'e3-hired');

  // T3, the one not chosen: "Not selected", and nothing to withdraw.
  await passed.goto('/trainee/jobs');
  const passedRow = passed.getByRole('table', { name: 'Your applications' }).getByRole('row', {
    name: new RegExp(TITLE),
  });
  await expect(passedRow.getByText('Not selected')).toBeVisible(NAVIGATION);
  await expect(passedRow.getByRole('button', { name: /Withdraw/ })).toHaveCount(0);

  // T3, the hired trainee: Hired, then Active with the agreed budget; marks it done.
  await chosen.goto('/trainee/jobs');
  await expect(chosen.getByRole('heading', { level: 1, name: 'My Jobs' })).toBeVisible(NAVIGATION);
  await expect(
    chosen.getByRole('table', { name: 'Your applications' }).getByText('Hired'),
  ).toBeVisible();
  await chosen
    .getByRole('navigation', { name: 'My jobs' })
    .getByRole('link', { name: /^Active\s*1$/ })
    .click();
  const card = chosen.getByRole('article').filter({ hasText: TITLE });
  await expect(card.getByText('290,000 RWF')).toBeVisible(NAVIGATION);
  await expect(card.getByText('7 days left')).toBeVisible();
  await shot(chosen, 't3-active');
  await fitsPhone(chosen);
  await card.getByRole('button', { name: 'Mark work as done' }).click();
  const confirm = chosen.getByRole('dialog');
  const doneSince = Date.now();
  await confirm.getByRole('button', { name: 'Mark as done' }).click();
  await expect(card.getByText(/Marked done on .* Waiting for/)).toBeVisible(NAVIGATION);
  expect(await latestEmail(page, `e3-${tag}@example.com`, doneSince, 'Work marked done')).toContain(
    TITLE,
  );

  // The employer sees it on the applicants page.
  await page.reload();
  await expect(page.getByText(/marked the work as done on/)).toBeVisible(NAVIGATION);

  await chosen.context().close();
  await passed.context().close();
  await admin.dispose();
});
