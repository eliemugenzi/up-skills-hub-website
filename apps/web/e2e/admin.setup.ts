import { expect, test as setup } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';
import { ensureTestAdmin } from './test-admin';

/*
 * Signs the tests' own admin in once, before the other tests, and saves the
 * session. Each staff sign-in emails a new code that replaces the last one,
 * so specs that signed in on their own at the same time could read each
 * other's codes; the admin specs reuse this session instead.
 */
setup('sign in as the admin', async ({ page }) => {
  await ensureTestAdmin();
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
  const since = Date.now();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  const code = /\b(\d{6})\b/.exec(await latestEmail(page, ADMIN_EMAIL, since, 'sign-in code'))![1]!;
  await page.getByLabel('6-digit verification code').fill(code);
  await expect(page).toHaveURL(/\/admin$/);
  await page.context().storageState({ path: ADMIN_STATE });
});
