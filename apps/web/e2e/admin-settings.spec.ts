import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';
import { INVITED_PREFIX, removeInvitedAdmins } from './test-admin';

/*
 * AD11 Settings (FR-ADM-10) against the real API and the development
 * database. The invited admins use INVITED_PREFIX and are deleted before and
 * after. The signed-in admin is shared with the other admin specs, so this
 * never changes its password for real (that would sign the others out); the
 * API e2e tests cover a successful change. Runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});
test.beforeAll(removeInvitedAdmins);
test.afterAll(removeInvitedAdmins);

test('an admin invites a colleague, resends their details, then deactivates them', async ({
  page,
}) => {
  const email = `${INVITED_PREFIX}${Date.now()}@example.com`;
  const name = 'Grace Mukamana';

  await page.goto('/admin');
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Admin users' })).toBeVisible();
  // Your own row has no actions.
  const me = page.getByRole('row', { name: new RegExp(ADMIN_NAME) });
  await expect(me.getByText('You', { exact: true })).toBeVisible();
  await expect(me.getByRole('button')).toHaveCount(0);

  // Invite: validation first, then the email with a temporary password.
  await page.getByRole('button', { name: 'Invite admin' }).click();
  const drawer = page.getByRole('dialog', { name: 'Invite admin' });
  await drawer.getByRole('button', { name: 'Send invitation' }).click();
  await expect(drawer.getByText('Enter their full name.')).toBeVisible();
  await drawer.getByLabel('Full name').fill(name);
  await drawer.getByLabel('Email').fill(email);
  const since = Date.now();
  await drawer.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  expect(await latestEmail(page, email, since, 'admin account')).toMatch(/Temporary password/);

  const row = page.getByRole('row', { name: new RegExp(email) });
  await expect(row.getByText('Invited')).toBeVisible();
  await expect(row.getByText('Never')).toBeVisible();

  // The same email cannot be invited twice.
  await page.getByRole('button', { name: 'Invite admin' }).click();
  await drawer.getByLabel('Full name').fill(name);
  await drawer.getByLabel('Email').fill(email);
  await drawer.getByRole('button', { name: 'Send invitation' }).click();
  await expect(drawer.getByText('An admin with this email already exists.')).toBeVisible();
  await drawer.getByRole('button', { name: 'Cancel' }).click();

  // Resend login details: confirm, then a new password is emailed.
  await row.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Resend login details' }).click();
  const resendSince = Date.now();
  await page.getByRole('dialog').getByRole('button', { name: 'Send new details' }).click();
  await expect(page.getByText(`New login details were emailed to ${email}.`)).toBeVisible();
  expect(await latestEmail(page, email, resendSince, 'staff login details')).toMatch(
    /new temporary password/i,
  );

  // Deactivate, then reactivate.
  await row.getByRole('button', { name: `More actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  await expect(row.getByText('Deactivated')).toBeVisible();
  await row.getByRole('button', { name: `Reactivate ${name}` }).click();
  await expect(row.getByText('Invited')).toBeVisible();
});

test('an admin renames themselves and needs their current password to change it', async ({
  page,
}) => {
  await page.goto('/admin/settings/account');
  await expect(page.getByRole('heading', { level: 2, name: 'My account' })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(ADMIN_EMAIL);

  const name = page.getByLabel('Full name');
  // Wait for the form to be ready (pre-filled), then replace the name.
  await expect(name).toHaveValue(ADMIN_NAME);
  await name.clear();
  await name.fill(`${ADMIN_NAME} Renamed`);
  await expect(name).toHaveValue(`${ADMIN_NAME} Renamed`);
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Your name was saved.')).toBeVisible();
  // The sidebar shows the new name. (The setup resets it on the next run.)
  await expect(
    page.getByText(`${ADMIN_NAME} Renamed`, { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();

  await page.getByLabel('Current password').fill('NotMyPassword1');
  await page.getByLabel('New password').fill('Another2026x');
  await page.getByLabel('Confirm password').fill('Another2026y');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('The passwords do not match.')).toBeVisible();
  await page.getByLabel('Confirm password').fill('Another2026x');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your current password is not correct.')).toBeVisible();
});

test('the Security tab shows what the platform uses and Fees is editable', async ({ page }) => {
  await page.goto('/admin/settings/security');
  await expect(page.getByText('Emailed sign-in code')).toBeVisible();
  await expect(page.getByText('Lock account after 5 failed logins')).toBeVisible();

  await page.getByRole('link', { name: /Fees & payments/ }).click();
  await expect(page).toHaveURL(/\/admin\/settings\/fees$/);
  // The posting rules are editable (FR-ADM-05); admin-marketplace.spec.ts changes them.
  await expect(page.getByLabel(/^Posting fee \(%\)/)).toBeVisible();
  await expect(page.getByLabel(/^Minimum task budget/)).toBeVisible();
  await expect(page.getByText(/A 300,000 RWF task costs [\d,]+ RWF to post\./)).toBeVisible();
});
