import path from 'node:path';
import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { E2E_PARTNER_PREFIX, snapshotSiteContent } from './test-admin';

/*
 * AD13 Services & partners (FR-SRV-01, FR-ADM-08) end to end: an admin edits
 * a service and sees the change on the public Services page at once, then
 * adds, edits, reorders and deletes a partner. Every service and partner is
 * put back afterwards. The test partner stays hidden, so specs that count
 * the public logos at the same time are not affected. Runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

let restore: () => Promise<void> = async () => {};
test.beforeAll(async () => {
  restore = await snapshotSiteContent();
});
test.afterAll(async () => {
  await restore();
});

const stamp = Date.now();
const summary = `Brand identities that people remember (${stamp}).`;
const partner = `${E2E_PARTNER_PREFIX} ${stamp}`;
const logo = path.join(__dirname, '../public/partners/auca.png');

test('an edited service shows on the public site at once', async ({ page }) => {
  await page.goto('/admin/services');
  await expect(page.getByRole('heading', { level: 1, name: 'Services & partners' })).toBeVisible();
  const list = page.getByRole('list', { name: 'Services, in website order' });
  await expect(list.getByRole('listitem')).toHaveCount(6);

  await page.getByRole('button', { name: 'Edit Branding & Design' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit service' });
  await drawer.getByLabel(/^Short description/).fill('');
  await drawer.getByRole('button', { name: 'Save service' }).click();
  await expect(drawer.getByLabel(/^Short description/)).toHaveAttribute('aria-invalid', 'true');

  await drawer.getByLabel(/^Short description/).fill(summary);
  await drawer.getByRole('textbox', { name: 'Benefit 1' }).fill('Logo and brand guide');
  await drawer.getByRole('button', { name: 'Save service' }).click();
  await expect(page.getByText('Branding & Design saved.')).toBeVisible();
  await expect(drawer).toBeHidden();
  await expect(list.getByText(summary)).toBeVisible();

  // The summary is on the Home cards; the benefits on the Services page.
  await page.goto('/');
  await expect(page.getByText(summary)).toBeVisible();
  await page.goto('/services');
  await expect(page.getByText('Logo and brand guide')).toBeVisible();
});

test('the request count links to that service’s requests in the inbox', async ({ page }) => {
  await page.goto('/admin/services');
  await page.getByRole('link', { name: 'See IT Support requests in the inbox' }).click();
  await expect(page).toHaveURL(/\/admin\/inbox\/service-requests\?q=it-support$/);
});

test('a partner is added, edited, reordered and deleted', async ({ page }) => {
  await page.goto('/admin/services/partners');
  await page.getByRole('button', { name: 'Add partner' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add partner' });

  // A logo is needed, and SVG is refused before upload.
  await drawer.getByLabel(/^Name/).fill(partner);
  await drawer.getByRole('checkbox', { name: 'Show the logo on the website' }).uncheck();
  await drawer.getByRole('button', { name: 'Save partner' }).click();
  await expect(drawer.getByText('Choose the partner’s logo.')).toBeVisible();
  await drawer.locator('input[type=file]').setInputFiles({
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await expect(drawer.getByText('Choose a PNG, JPG or WebP image.')).toBeVisible();

  await drawer.locator('input[type=file]').setInputFiles(logo);
  await drawer.getByLabel(/^Website/).fill('example.rw');
  await drawer.getByRole('button', { name: 'Save partner' }).click();
  await expect(page.getByText(`${partner} was added.`)).toBeVisible();

  const list = page.getByRole('list', { name: 'Partners, in website order' });
  const row = list.getByRole('listitem').filter({ hasText: partner });
  await expect(row).toBeVisible();
  await expect(row.getByText('Hidden', { exact: true })).toBeVisible();
  await expect(row.getByText('example.rw')).toBeVisible();
  await expect(list.getByRole('listitem').last()).toContainText(partner);
  const logoUrl = await row.getByRole('img').getAttribute('src');
  expect(logoUrl).toContain('content%2Ffiles%2Fpartners');

  // Hidden partners stay off the public site.
  const home = await page.request.get('/api/partners');
  expect(JSON.stringify(await home.json())).not.toContain(partner);

  await row.getByRole('button', { name: `Move ${partner} up` }).click();
  await expect(list.getByRole('listitem').nth(-2)).toContainText(partner);
  await expect(row.getByRole('button', { name: `Move ${partner} down` })).toBeEnabled();

  await row.getByRole('button', { name: `Edit ${partner}` }).click();
  const edit = page.getByRole('dialog', { name: 'Edit partner' });
  await expect(edit.getByLabel(/^Website/)).toHaveValue('https://example.rw');
  await edit.getByLabel(/^Website/).fill('');
  await edit.getByRole('button', { name: 'Save partner' }).click();
  await expect(page.getByText(`${partner} saved.`)).toBeVisible();
  await expect(row.getByText('No website')).toBeVisible();

  await row.getByRole('button', { name: `Delete ${partner}` }).click();
  const confirm = page.getByRole('dialog', { name: `Delete ${partner}?` });
  await confirm.getByRole('button', { name: 'Delete partner' }).click();
  await expect(page.getByText(`${partner} was deleted.`)).toBeVisible();
  await expect(list.getByText(partner)).toHaveCount(0);
});
