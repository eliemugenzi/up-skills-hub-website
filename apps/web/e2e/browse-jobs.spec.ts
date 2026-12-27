import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { latestEmail } from './mailpit';
import { signInAsNewTrainee } from './trainee-session';

/*
 * M3 Browse Jobs and M4 Task details and apply (FR-JOB-01..04), on the test
 * database. A new employer pays (simulated) for a task and the admin
 * approves it. A visitor finds it and is asked to sign in; a new trainee
 * finds it, applies (the employer is emailed), withdraws and can apply
 * again. Admin sign-in codes are per account, so this runs once, on desktop.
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
const TITLE = `M4 Storefront ${tag}`;
const EMPLOYER = `M4 Employer ${tag}`;
const EMPLOYER_EMAIL = `m4-${tag}@example.com`;
const COVER =
  'I have built three responsive storefronts in React for Kigali shops and can start on Monday.';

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
async function postAndPay(employer: APIRequestContext, skillIds: string[]) {
  const created = await employer.post('/api/employer/tasks', {
    multipart: {
      data: JSON.stringify({
        title: TITLE,
        description:
          'An automated M4 task: a five-page storefront with a product list and a contact form.',
        skillIds,
        budgetRwf: 250_000,
        deadlineKind: 'DAYS',
        deadlineDays: 10,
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

test('a visitor is asked to sign in, and a trainee applies, withdraws and can apply again', async ({
  page,
  browser,
  baseURL,
}) => {
  // A new employer (in their own browser) pays for a task; the admin approves it.
  const employerContext = await browser.newContext({ storageState: ADMIN_STATE });
  const employerPage = await employerContext.newPage();
  await signInAsNewEmployer(employerPage, { name: EMPLOYER, email: EMPLOYER_EMAIL });
  const { skills } = (await (await employerPage.request.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const taskId = await postAndPay(employerPage.request, [
    skills.find((skill) => skill.name === 'React')!.id,
  ]);
  await employerContext.close();
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  expect((await admin.post(`/api/admin/tasks/${taskId}/approve`)).status()).toBe(200);
  await admin.dispose();

  // M3 as a visitor: search finds the task; the card opens M4, which asks them to sign in.
  const visitorContext = await browser.newContext({ storageState: undefined });
  const visitor = await visitorContext.newPage();
  await visitor.goto('/jobs');
  await expect(visitor.getByRole('link', { name: 'Browse Jobs' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await visitor.getByLabel('Search').fill(tag);
  await expect(visitor).toHaveURL(new RegExp(`q=${tag}`), NAVIGATION);
  await expect(visitor.getByRole('heading', { name: '1 open task' })).toBeVisible(NAVIGATION);
  await expect(visitor.getByText('250,000 RWF')).toBeVisible();
  await expect(visitor.getByText('10 days left')).toBeVisible();
  await shot(visitor, 'm3-browse-jobs');
  await fitsPhone(visitor);
  await visitor.getByRole('link', { name: `View and apply: ${TITLE}` }).click();
  await expect(visitor).toHaveURL(new RegExp(`/jobs/${taskId}$`), NAVIGATION);
  await expect(visitor.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
  await expect(
    visitor.getByRole('heading', { name: 'Sign in as a trainee or intern to apply' }),
  ).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
    'href',
    `/login?next=${encodeURIComponent(`/jobs/${taskId}`)}`,
  );
  await shot(visitor, 'm4-task-details-visitor');
  await fitsPhone(visitor);
  await visitorContext.close();

  // A new trainee finds the task and applies from the drawer.
  await signInAsNewTrainee(page, {
    fullName: `Applicant ${tag}`,
    email: `m4-t-${tag}@example.com`,
  });
  await page.goto(`/jobs?q=${tag}`);
  await page.getByRole('link', { name: `View and apply: ${TITLE}` }).click();
  await expect(page).toHaveURL(new RegExp(`/jobs/${taskId}$`), NAVIGATION);
  await shot(page, 'm4-task-details');
  await page.getByRole('button', { name: 'Apply for this task' }).click();
  const drawer = page.getByRole('dialog', { name: 'Apply for this task' });
  await expect(drawer.getByText('Card the employer will see')).toBeVisible();
  await drawer.getByLabel(/Cover message/).fill('Too short');
  await drawer.getByRole('button', { name: 'Submit application' }).click();
  await expect(drawer.getByText('Write at least 30 characters.')).toBeVisible();
  await drawer.getByLabel(/Cover message/).fill(COVER);
  await drawer.getByLabel(/Proposed price/).fill('240,000');
  await drawer.getByLabel(/Delivery time/).fill('7');
  await shot(page, 'm4-apply-drawer');
  const since = Date.now();
  await drawer.getByRole('button', { name: 'Submit application' }).click();

  // Applied: the panel replaces the button, and the employer is emailed.
  await expect(page.getByRole('heading', { name: /^Application sent on / })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByText('240,000 RWF')).toBeVisible();
  await expect(page.getByText('7 days')).toBeVisible();
  await expect(page.getByText('1 applicant')).toBeVisible();
  await shot(page, 'm4-applied');
  await fitsPhone(page);
  expect(await latestEmail(page, EMPLOYER_EMAIL, since)).toContain(TITLE);

  // Withdraw after confirming; they can apply again while the task is open.
  await page.getByRole('button', { name: 'Withdraw application' }).click();
  const confirm = page.getByRole('dialog', { name: 'Withdraw your application?' });
  await confirm.getByRole('button', { name: 'Withdraw' }).click();
  await expect(page.getByText('You withdrew your application.')).toBeVisible(NAVIGATION);
  await expect(page.getByRole('button', { name: 'Apply for this task' })).toBeVisible();
});
