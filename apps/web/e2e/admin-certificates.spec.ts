import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';
import { fitsPhone, shot } from './marketplace-helpers';
import { E2E_CERTIFICATE_PREFIX, removeCertificateTestData } from './test-admin';

/*
 * AD15 Certificates (FR-CRT-31..37) against the test API: an Admin generates
 * a certificate for a walk-in with the live preview, opens the PDF, corrects
 * the name with a reason, revokes and restores it, and checks the Trainers
 * tab. Runs once, on desktop, and checks the phone layout by resizing.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});
test.beforeAll(removeCertificateTestData);
test.afterAll(removeCertificateTestData);

const NAVIGATION = { timeout: 20_000 };

test('an admin generates, corrects, revokes and restores a certificate', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const name = `Certificate Flow ${stamp}`;
  const email = `${E2E_CERTIFICATE_PREFIX}${stamp}@example.com`;
  const adminApi = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  const created = await adminApi.post('/api/admin/trainees', {
    data: {
      fullName: name,
      email,
      phone: '0788 123 456',
      programs: [{ slug: 'web-design', mode: 'ONSITE' }],
      academicInternship: false,
    },
  });
  expect(created.status()).toBe(201);
  const { memberId } = (await created.json()) as { memberId: string };

  // The sidebar leads to AD15.
  await page.goto('/admin');
  await page.getByRole('link', { name: 'Certificates' }).first().click();
  await expect(page).toHaveURL(/\/admin\/certificates$/, NAVIGATION);
  await expect(page.getByRole('heading', { level: 1, name: 'Certificates' })).toBeVisible();
  await expect(page.getByText('Approval queue')).toBeVisible();

  // Generate: find the person, the program and dates fill in, the preview shows the page.
  await page.getByRole('button', { name: 'Generate certificate' }).click();
  const drawer = page.getByRole('dialog', { name: 'Generate certificate' });
  await drawer.getByLabel(/^Person/).fill(memberId);
  await drawer.getByRole('button', { name: new RegExp(name) }).click();
  await expect(drawer.getByRole('combobox', { name: 'Program', exact: true })).toContainText(
    'Training Program / Web Design',
  );
  await expect(drawer.getByLabel(/^Name on certificate/)).toHaveValue(name);
  await expect(drawer.getByLabel(/^Program label/)).toHaveValue('Training Program / Web Design');
  const preview = drawer.frameLocator('iframe[title="Preview of the certificate"]');
  await expect(preview.getByText(`Certificate ID: ${memberId}`)).toBeVisible(NAVIGATION);
  await expect(preview.getByText(name)).toBeVisible();
  await shot(page, 'ad15-generate');
  const since = Date.now();
  await drawer.getByRole('button', { name: 'Issue certificate' }).click();
  await expect(
    page.getByText(`Certificate ${memberId} issued and emailed to ${name}.`),
  ).toBeVisible(NAVIGATION);
  expect(await latestEmail(page, email, since, 'certificate is ready')).toContain(memberId);

  // The row, and its stored PDF.
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row.getByText('Valid', { exact: true })).toBeVisible();
  const pdf = await adminApi.get(
    (await row.getByRole('link', { name: /View the PDF/ }).getAttribute('href'))!,
  );
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await shot(page, 'ad15-list');
  await fitsPhone(page);

  // Edit with a reason: same number, history shows the change.
  await row.getByRole('button', { name: /^Edit / }).click();
  const edit = page.getByRole('dialog', { name: /Edit certificate/ });
  await expect(edit.getByText('v1 · Issued · Current')).toBeVisible(NAVIGATION);
  await edit.getByLabel(/^Name on certificate/).fill(`${name} Uwase`);
  await edit.getByRole('button', { name: 'Save & regenerate PDF' }).click();
  await expect(edit.getByText('Give a reason.')).toBeVisible();
  await edit.getByLabel(/^Reason for change/).fill('Surname from the national ID');
  await edit.getByRole('button', { name: 'Save & regenerate PDF' }).click();
  await expect(page.getByText(`Certificate ${memberId} updated`)).toBeVisible(NAVIGATION);
  const renamed = page.getByRole('row', { name: new RegExp(`${name} Uwase`) });
  await renamed.getByRole('button', { name: /^Edit / }).click();
  await expect(page.getByRole('dialog').getByText('v2 · Edited · Current')).toBeVisible(NAVIGATION);
  await expect(page.getByRole('dialog').getByText('Surname from the national ID')).toBeVisible();
  await page.keyboard.press('Escape');

  // Revoke needs a reason; then the status filter finds it; restore makes it valid again.
  await renamed.getByRole('button', { name: /^Revoke / }).click();
  const revoke = page.getByRole('dialog', { name: `Revoke ${memberId}?` });
  await expect(revoke.getByText('This certificate will show as Revoked')).toBeVisible();
  await revoke.getByRole('button', { name: 'Revoke' }).click();
  await expect(revoke.getByText('Give a reason.')).toBeVisible();
  await revoke.getByLabel(/^Reason for revocation/).fill('Issued by mistake');
  await revoke.getByRole('button', { name: 'Revoke' }).click();
  await expect(page.getByText(`Certificate ${memberId} revoked.`)).toBeVisible(NAVIGATION);
  await expect(renamed.getByText('Revoked', { exact: true })).toBeVisible();

  await page.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Revoked' }).click();
  await expect(page).toHaveURL(/status=revoked/, NAVIGATION);
  await expect(renamed).toBeVisible();

  await renamed.getByRole('button', { name: /^Restore / }).click();
  const restore = page.getByRole('dialog', { name: `Restore ${memberId}?` });
  await restore.getByLabel(/^Reason/).fill('Revoked by mistake');
  await restore.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText(`Certificate ${memberId} is valid again.`)).toBeVisible(NAVIGATION);

  // Trainers tab: read-only, with a link to Settings.
  await page.getByRole('link', { name: 'Trainers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Who reviews which program' })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByRole('link', { name: 'Manage trainers' })).toHaveAttribute(
    'href',
    '/admin/settings#trainers',
  );
  await adminApi.dispose();
});
