import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * Ad2 Trainees & Interns (FR-ADM-01) against the real API and the
 * development database: an Admin creates a walk-in account by hand, finds
 * it in the list, gives a completion badge, resets the password and
 * deactivates it. Admin sign-in codes are per account, so this runs once,
 * on desktop, after the registrations spec (same admin, serial).
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

test('an admin creates a walk-in, gives a badge, resets and deactivates', async ({ page }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const fullName = `Ad2 Walk In ${stamp}`;
  const email = `ad2-${stamp}@example.com`;
  await page.goto('/admin');

  // AD1 overview: the action queue links to the registrations screen.
  await expect(
    page.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ready for an account' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Registrations per week' })).toBeVisible();
  await page.getByRole('link', { name: 'Review' }).first().click();
  await expect(page).toHaveURL(/\/admin\/registrations\?status=new/);

  await page.goto('/admin/trainees');
  await expect(page.getByRole('heading', { level: 1, name: 'Trainees & Interns' })).toBeVisible();

  // Manual creation from the drawer.
  await page.getByRole('button', { name: 'Create account' }).click();
  const drawer = page.getByRole('dialog', { name: 'Create account' });
  await drawer.getByText('Manual', { exact: true }).click();
  await drawer.getByLabel('Full name').fill(fullName);
  await drawer.getByLabel('Email').fill(email);
  await drawer.getByLabel('Phone').fill('0788 123 456');
  await drawer.getByPlaceholder(/Search \d+ programs/).fill('Excel');
  await drawer
    .getByRole('checkbox', { name: /Microsoft Excel for Business/ })
    .first()
    .check();
  await drawer.getByRole('radio', { name: 'Onsite' }).first().check({ force: true });
  const since = Date.now();
  await drawer.getByRole('button', { name: 'Create account' }).click();
  await expect(drawer.getByText(/Account created\. USH-\d{4}-TRA-[A-Z]{2,4}-\d{4}/)).toBeVisible();
  const memberId = /USH-\d{4}-TRA-[A-Z]{2,4}-\d{4}/.exec(
    await drawer.getByText(/Account created/).innerText(),
  )![0];
  expect(await latestEmail(page, email, since)).toContain(memberId);

  // The list finds it by ID.
  await page.keyboard.press('Escape');
  await page.getByLabel('Search trainees and interns').fill(memberId);
  await expect(page).toHaveURL(new RegExp(`q=${memberId}`));
  await page.getByRole('link', { name: fullName }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: fullName })).toBeVisible();

  // Completion badge.
  await page.getByRole('button', { name: 'Mark completed' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give the badge' }).click();
  await expect(page.getByText(/^Completed \d/)).toBeVisible();

  // Reset password: a new temporary password is emailed.
  const resetAt = Date.now();
  await page.getByRole('button', { name: 'Reset password' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByText(/new temporary password/i).first()).toBeVisible();
  expect(await latestEmail(page, email, resetAt)).toContain(memberId);

  // Deactivate, then the status says so.
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Deactivate/ })
    .click();
  await expect(page.getByText('Deactivated', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible();
});
