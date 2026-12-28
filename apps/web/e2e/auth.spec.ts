import { expect, type Page, test } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * Authentication flows (A1–A4) against the real API on the test database,
 * which Playwright rebuilds and seeds before each run (e2e/start-api.mjs).
 * Emails are read from Mailpit.
 *
 * Seeded accounts (apps/api/src/database/seed.ts), password SEED_PASSWORD:
 * USH-2026-TRA-BD-0001, once USH-2026-0002 (ready trainee), hiring@kigalitech.example.com (approved
 * employer). Staff sign in as the tests' own admin (e2e/test-admin.ts).
 */
const PASSWORD = process.env.SEED_PASSWORD ?? 'Kigali2026';
const TRAINEE_ID = 'USH-2026-TRA-BD-0001';
/** FR-ID-05: the same trainee's ID from before SRD 5.1, which still signs in. */
const LEGACY_TRAINEE_ID = 'USH-2026-0002';
const TRAINEE_EMAIL = 'eric.trainee@example.com';
const EMPLOYER_EMAIL = 'hiring@kigalitech.example.com';
async function logOut(page: Page) {
  // Under 1024px the dashboard links and Log out are in the menu.
  const menu = page.getByRole('button', { name: 'Open menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login/);
}

test('logged-out visitors are sent from a dashboard to the login page', async ({ page }) => {
  await page.goto('/trainee');
  await expect(page).toHaveURL(/\/login\?next=%2Ftrainee$/);
  await page.goto('/employer');
  await expect(page).toHaveURL(/\/login\?as=employer&next=%2Femployer$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin/);
});

test('a trainee logs in with their ID, lands on their dashboard and logs out', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();
  await page.getByLabel('Trainee or Intern ID').fill(TRAINEE_ID.toLowerCase());
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(/\/trainee$/);
  await expect(page.locator('#main').getByText(TRAINEE_ID, { exact: true })).toBeVisible();

  // FR-AUTH-08: a trainee cannot open the employer dashboard.
  await page.goto('/employer');
  await expect(page).toHaveURL(/\/trainee$/);
  // Logged-in users skip the login page.
  await page.goto('/login');
  await expect(page).toHaveURL(/\/trainee$/);

  await logOut(page);
  await page.goto('/trainee');
  await expect(page).toHaveURL(/\/login/);

  // FR-ID-05: the old ID still signs in, and the dashboard shows the new one.
  await page.goto('/login');
  await page.getByLabel('Trainee or Intern ID').fill(LEGACY_TRAINEE_ID);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/trainee$/);
  await expect(page.locator('#main').getByText(TRAINEE_ID, { exact: true })).toBeVisible();
  await logOut(page);
});

test('a wrong password shows how many attempts are left', async ({ page }) => {
  // A fresh unknown ID each run, so repeated runs never lock a real account.
  const unknownId = `USH-2026-${String((Date.now() % 9000) + 1000)}`;
  await page.goto('/login');
  await page.getByLabel('Trainee or Intern ID').fill(unknownId);
  await page.getByLabel('Password', { exact: true }).fill('wrong-password-1');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'incorrect' })).toContainText(
    'attempts left',
  );
});

test('an employer opening their dashboard logs in on the Employer tab and returns there', async ({
  page,
}) => {
  await page.goto('/employer');
  await expect(page).toHaveURL(/\/login\?as=employer&next=/);
  await expect(page.getByRole('link', { name: 'Employer', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByLabel('Email').fill(EMPLOYER_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/employer$/);
  // AD5: the approved company's own details.
  await expect(
    page.getByRole('heading', { name: 'Welcome, Kigali Tech Ltd. Your account is approved.' }),
  ).toBeVisible();
  await logOut(page);
});

test("the public header shows a signed-in user's name with My Dashboard and Log out (FR-GLB-04)", async ({
  page,
}) => {
  await page.goto('/login?as=employer');
  await page.getByLabel('Email').fill(EMPLOYER_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/employer$/);

  await page.goto('/about');
  const header = page.getByRole('banner');
  const mobileMenu = header.getByRole('button', { name: 'Open menu' });
  if (await mobileMenu.isVisible()) {
    // Under 1280px the account sits at the end of the menu.
    await mobileMenu.click();
    const account = page.getByRole('region', { name: 'Your account' });
    await expect(account).toContainText('Signed in as');
    // An employer gets "Hire Talent" but not "Join Training".
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('link', { name: 'Hire Talent' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /Join Training/ })).toHaveCount(0);
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Login' })).toHaveCount(0);
    await account.getByRole('link', { name: 'My Dashboard' }).click();
    await expect(page).toHaveURL(/\/employer$/);
    await page.goto('/about');
    await header.getByRole('button', { name: 'Open menu' }).click();
    await page
      .getByRole('region', { name: 'Your account' })
      .getByRole('button', { name: 'Log out' })
      .click();
  } else {
    await expect(header.getByRole('link', { name: 'Login' })).toHaveCount(0);
    // An employer gets "Hire Talent" but not "Join Training".
    await expect(header.getByRole('link', { name: 'Hire Talent' })).toBeVisible();
    await expect(header.getByRole('link', { name: /Join Training/ })).toHaveCount(0);
    const account = header.locator('button[aria-haspopup="menu"]');
    await account.click();
    const menu = page.getByRole('menu', { name: 'Your account' });
    await menu.getByRole('menuitem', { name: 'My Dashboard' }).click();
    await expect(page).toHaveURL(/\/employer$/);
    await page.goto('/about');
    await account.click();
    await menu.getByRole('menuitem', { name: 'Log out' }).click();
  }
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/about');
  if (await mobileMenu.isVisible()) {
    await mobileMenu.click();
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Login' })).toBeVisible();
  } else {
    await expect(header.getByRole('link', { name: 'Login' })).toBeVisible();
  }
});

test.describe('flows that change shared state', () => {
  // Codes and reset links are per account: run these once, on desktop only.
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
  });

  test('staff log in with the code emailed to them', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Email').fill(ADMIN_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
    const since = Date.now();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused();
    const code = /\b(\d{6})\b/.exec(
      await latestEmail(page, ADMIN_EMAIL, since, 'sign-in code'),
    )![1]!;
    // The last digit submits the form on its own.
    await page.getByLabel('6-digit verification code').fill(code);
    await expect(page).toHaveURL(/\/admin$/);
    await logOut(page);
  });

  test('a trainee resets a forgotten password from the emailed link', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/\/forgot-password\?as=trainee/);
    await page.getByLabel('Trainee or Intern ID').fill(TRAINEE_ID);
    const since = Date.now();
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText(/If an account exists, we sent a reset link/)).toBeVisible();

    const link = /(http\S+\/reset-password\?token=[\w-]{43})/.exec(
      await latestEmail(page, TRAINEE_EMAIL, since),
    )![1]!;
    await page.goto(new URL(link).pathname + new URL(link).search);
    await page.getByLabel('New password').fill('short');
    await expect(page.getByText('A number: not yet')).toBeAttached();
    // Reset to the seed password so the other tests keep working.
    await page.getByLabel('New password').fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(
      page.getByRole('heading', { name: 'Your password has been changed' }),
    ).toBeVisible();

    // The link works only once.
    await page.goto(new URL(link).pathname + new URL(link).search);
    await expect(page.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
  });
});

test('an unusable reset link shows the invalid state', async ({ page }) => {
  await page.goto('/reset-password?token=not-a-real-token');
  await expect(page.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Send a new link' })).toHaveAttribute(
    'href',
    '/forgot-password',
  );
});

test('staff reach their own "Forgot password" from the staff login', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password\?as=staff$/);
  await expect(page.getByText(/staff email/)).toBeVisible();
  // No trainee/employer tabs for staff.
  await expect(page.getByRole('link', { name: 'Trainee / Intern' })).toHaveCount(0);
  await page.getByLabel('Email').fill('nobody-staff@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/If an account exists, we sent a reset link/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to login' })).toHaveAttribute(
    'href',
    '/admin/login',
  );

  // A dead staff link asks for a new staff link.
  await page.goto('/reset-password?token=not-a-real-token&for=staff');
  await expect(page.getByRole('link', { name: 'Send a new link' })).toHaveAttribute(
    'href',
    '/forgot-password?as=staff',
  );
});

test('the employer registration form validates and needs consent', async ({ page }) => {
  await page.goto('/register/employer');
  await expect(page.getByRole('heading', { level: 1, name: 'Hire trained talent' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect(page.getByText('Enter the company or your full name.')).toBeVisible();
  await expect(page.getByText(/Please agree/)).toBeVisible();
});

test('an employer submits a sign-up request and sees it is under review', async ({
  page,
}, testInfo) => {
  // Each run adds one pending employer (FR-AUTH-05) with a unique example.com address.
  const email = `e2e-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto('/register/employer');
  await page.getByLabel(/^Company or full name/).fill('E2E Test Company');
  await page.getByLabel(/^Contact person/).fill('E2E Tester');
  await page.getByLabel(/^Work email/).fill(email);
  await page.getByLabel(/^Phone/).fill('788 123 456');
  await page.getByLabel(/^Short description/).fill('Automated test request, safe to reject.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit for approval' }).click();

  await expect(
    page.getByRole('heading', { name: 'Thanks! Your request is under review' }),
  ).toBeFocused();
  await expect(page.getByText(email)).toBeVisible();
});
