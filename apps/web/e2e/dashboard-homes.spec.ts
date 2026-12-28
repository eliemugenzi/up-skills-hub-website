import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * AD3/AD4 homes against the real API and the development database: an
 * admin creates a trainee and an intern, sets the intern's stage; each one
 * signs in for the first time, sets a password and sees their own home.
 * Admin sign-in codes are per account, so this runs once, on desktop.
 */
const NEW_PASSWORD = 'HomeTest2026';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

/** Creates an account through the admin API; returns its ID and emailed password. */
async function createAccount(page: Page, body: object, email: string) {
  const since = Date.now();
  const response = await page.request.post('/api/admin/trainees', { data: { ...body, email } });
  expect(response.status()).toBe(201);
  const { id, memberId } = (await response.json()) as { id: string; memberId: string };
  const password = /Temporary password: (\S+)/.exec(await latestEmail(page, email, since))![1]!;
  return { id, memberId, password };
}

async function firstLogin(page: Page, memberId: string, password: string) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Trainee or Intern ID').fill(memberId);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/first-login/);
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Continue to my dashboard' }).click();
  await expect(page).toHaveURL(/\/trainee$/);
}

test('a trainee and an intern each see their own home', async ({ page }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await page.goto('/admin');
  const trainee = await createAccount(
    page,
    {
      fullName: 'Home Trainee',
      phone: '0788 123 456',
      programs: [{ slug: 'frontend-development', mode: 'ONSITE' }],
      academicInternship: false,
    },
    `home-trainee-${stamp}@example.com`,
  );
  const intern = await createAccount(
    page,
    {
      fullName: 'Home Intern',
      phone: '0788 123 457',
      programs: [],
      academicInternship: true,
      internshipTrack: 'BM',
    },
    `home-intern-${stamp}@example.com`,
  );
  const detail = await page.request.get(`/api/admin/trainees/${intern.id}`);
  const enrolmentId = ((await detail.json()) as { trainee: { enrolments: { id: string }[] } })
    .trainee.enrolments[0]!.id;
  const staged = await page.request.put(
    `/api/admin/trainees/${intern.id}/enrolments/${enrolmentId}/stage`,
    { data: { stage: 3 } },
  );
  expect(staged.status()).toBe(200);

  // AD3: the trainee's program with its fee and progress.
  await firstLogin(page, trainee.memberId, trainee.password);
  await expect(page.getByRole('heading', { level: 1, name: /, Home$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frontend Development' })).toBeVisible();
  await expect(page.getByText('70,000 RWF / month')).toBeVisible();
  await expect(page.getByText('Month 1 of 3')).toBeVisible();
  await expect(page.locator('#main').getByText(trainee.memberId, { exact: true })).toBeVisible();

  // AD4: the intern sees the stage the admin set.
  await firstLogin(page, intern.memberId, intern.password);
  await expect(page.locator('#main').getByText('My internship', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Stage 3 of \d+$/)).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toContainText('3.');
  await expect(page.locator('#main').getByText('Intern ID')).toBeVisible();
});
