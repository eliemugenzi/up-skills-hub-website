import { type APIRequestContext, expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { fitsPhone, shot } from './marketplace-helpers';
import { E2E_CERTIFICATE_PREFIX, removeCertificateTestData } from './test-admin';
import { signInAsNewTrainee } from './trainee-session';

/*
 * PR 4 of certificates against the test API: a trainee finds their
 * certificate in My Certificates (T8), opens its details (T10), downloads
 * and shares it; anyone checks it on /verify (S7), by number or link; once
 * revoked it stays listed with the reason, can't be downloaded or shared,
 * and verifies as Revoked. Runs once, on desktop, and checks phone layouts
 * by resizing.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});
test.beforeAll(removeCertificateTestData);
test.afterAll(removeCertificateTestData);

const NAVIGATION = { timeout: 20_000 };

async function issueFor(admin: APIRequestContext, memberId: string) {
  const found = await admin.get(`/api/admin/certificates/candidates?q=${memberId}`);
  const [person] = (
    (await found.json()) as {
      candidates: { enrolments: { enrolmentId: string }[] }[];
    }
  ).candidates;
  const issued = await admin.post('/api/admin/certificates', {
    data: {
      enrolmentId: person!.enrolments[0]!.enrolmentId,
      recipientName: 'Certificate Holder',
      programLabel: 'Training Program / Frontend Development',
      startDate: '2026-09-01',
      endDate: '2026-12-01',
      issueDate: '2026-12-10',
    },
  });
  expect(issued.status()).toBe(201);
  return ((await issued.json()) as { certificate: { id: string } }).certificate.id;
}

test('a trainee shares their certificate, anyone verifies it, and revoking shows everywhere', async ({
  page,
  baseURL,
  browser,
}) => {
  test.setTimeout(150_000);
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const memberId = await signInAsNewTrainee(page, {
    fullName: `Certificate Holder ${stamp}`,
    email: `${E2E_CERTIFICATE_PREFIX}${stamp}@example.com`,
  });

  // T8 empty state before anything is issued.
  await page.getByRole('link', { name: 'My Certificates' }).first().click();
  await expect(page).toHaveURL(/\/trainee\/certificates$/, NAVIGATION);
  await expect(page.getByText('No certificates yet')).toBeVisible();

  const certificateId = await issueFor(admin, memberId);
  await page.reload();

  // The card: a live preview of the page (the frame loads with the trainee's session), details and actions.
  const card = page
    .getByRole('listitem')
    .filter({ hasText: 'Training Program / Frontend Development' });
  await expect(card.getByText(memberId)).toBeVisible();
  await expect(card.getByText('Valid', { exact: true }).first()).toBeVisible();
  await expect(
    card.frameLocator('iframe').getByText('Certificate Holder', { exact: true }),
  ).toBeVisible(NAVIGATION);
  const download = await page.request.get(
    (await card.getByRole('link', { name: /^Download your/ }).getAttribute('href'))!,
  );
  expect(download.headers()['content-disposition']).toMatch(/^attachment;/);
  expect((await download.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await expect(card.getByRole('link', { name: /^Verify your/ })).toHaveAttribute(
    'href',
    new RegExp(`/verify/${memberId}$`),
  );
  await shot(page, 't8-my-certificates');
  await fitsPhone(page);

  // Share: link to copy, LinkedIn pre-filled, WhatsApp and email.
  await card.getByRole('button', { name: /^Share your/ }).click();
  const share = page.getByRole('dialog', { name: 'Share your certificate' });
  await expect(share.getByLabel('Verification link')).toHaveValue(
    new RegExp(`/verify/${memberId}$`),
  );
  const linkedIn = await share
    .getByRole('link', { name: 'Add to LinkedIn profile' })
    .getAttribute('href');
  expect(linkedIn).toContain('startTask=CERTIFICATION_NAME');
  expect(linkedIn).toContain(`certId=${memberId}`);
  expect(linkedIn).toContain('organizationName=Up+Skills+Hub');
  await expect(share.getByRole('link', { name: 'Share on WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\//,
  );
  await page.keyboard.press('Escape');

  // T10 details.
  await card.getByRole('link', { name: /^View details/ }).click();
  await expect(page).toHaveURL(new RegExp(`/trainee/certificates/${certificateId}$`), NAVIGATION);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Frontend Development Certificate' }),
  ).toBeVisible();
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Download your/ })).toBeVisible();
  await shot(page, 't10-details');
  await fitsPhone(page);

  // S7: anyone, signed out, by typing the number in lower case.
  const visitor = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await visitor.goto('/verify');
  await expect(
    visitor.getByRole('heading', { level: 1, name: 'Verify a certificate' }),
  ).toBeVisible();
  await visitor.getByRole('button', { name: 'Verify' }).click();
  await expect(visitor.getByText('Enter the certificate number.')).toBeVisible();
  await visitor.getByLabel('Certificate number').fill(` ${memberId.toLowerCase()} `);
  await visitor.getByRole('button', { name: 'Verify' }).click();
  await expect(visitor).toHaveURL(new RegExp(`/verify/${memberId}$`), NAVIGATION);
  await expect(visitor.getByRole('heading', { level: 1, name: 'Valid certificate' })).toBeVisible();
  await expect(visitor.getByText('Certificate Holder', { exact: true })).toBeVisible();
  await expect(visitor.getByText('Training Program / Frontend Development')).toBeVisible();
  await expect(visitor.getByText('@example.com')).toHaveCount(0);
  await shot(visitor, 's7-valid');
  await fitsPhone(visitor);

  await visitor.goto('/verify/USH-2026-TRA-WD-9999');
  await expect(
    visitor.getByRole('heading', { level: 1, name: 'Certificate Not Found' }),
  ).toBeVisible();

  // Revoked: still listed with the reason; no download or share; /verify says Revoked.
  const revoked = await admin.post(`/api/admin/certificates/${certificateId}/revoke`, {
    data: { reason: 'The end date was wrong' },
  });
  expect(revoked.status()).toBe(200);
  await page.reload();
  await expect(page.getByText('The end date was wrong')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Download your/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Share your/ })).toBeDisabled();
  await expect(page.getByText('Revoked', { exact: true }).first()).toBeVisible();
  // T10 revoked: the certificate page itself carries the REVOKED stamp, as its PDF does.
  await expect(
    page.frameLocator('iframe').first().getByText('REVOKED', { exact: true }),
  ).toBeVisible(NAVIGATION);
  await shot(page, 't10-revoked');

  await visitor.goto(`/verify/${memberId}`);
  await expect(
    visitor.getByRole('heading', { level: 1, name: 'Revoked certificate' }),
  ).toBeVisible();
  await expect(visitor.getByText('The end date was wrong')).toHaveCount(0);
  await shot(visitor, 's7-revoked');

  await visitor.close();

  // The scanner: a refused camera explains itself; a read certificate code opens its result.
  const denied = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await denied.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await denied.goto('/verify');
  await denied.getByRole('button', { name: 'Scan QR code' }).click();
  await expect(denied.getByText('Camera access was refused.', { exact: false })).toBeVisible(
    NAVIGATION,
  );
  await denied.getByRole('button', { name: 'Cancel' }).click();
  await expect(denied.getByLabel('Certificate number')).toBeVisible();
  await denied.close();

  const scanner = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await scanner.addInitScript((link) => {
    // A blank camera, and a detector that sees a certificate's QR code on the second read.
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 320;
      canvas.getContext('2d')!.fillRect(0, 0, 320, 320);
      return canvas.captureStream(5);
    };
    let reads = 0;
    (window as unknown as { BarcodeDetector: unknown }).BarcodeDetector = class {
      static getSupportedFormats = async () => ['qr_code'];
      detect = async () => (++reads > 1 ? [{ rawValue: link }] : []);
    };
  }, `https://upskillshub.rw/verify/${memberId}`);
  await scanner.goto('/verify');
  await scanner.getByRole('button', { name: 'Scan QR code' }).click();
  await expect(scanner).toHaveURL(new RegExp(`/verify/${memberId}$`), NAVIGATION);
  await expect(
    scanner.getByRole('heading', { level: 1, name: 'Revoked certificate' }),
  ).toBeVisible();
  await scanner.close();

  await admin.dispose();
});
