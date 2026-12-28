import { type Browser, expect, type Page, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';
import { fitsPhone, shot } from './marketplace-helpers';
import { E2E_CERTIFICATE_PREFIX, programIdBySlug, removeCertificateTestData } from './test-admin';
import { signInAsNewTrainee } from './trainee-session';

/*
 * PR 5 of certificates (FR-CRT-01..17, FR-CRT-46) against the test API: a
 * trainee whose program staff marked completed requests a certificate (T9);
 * their trainer asks for a change (TR1); the trainee updates and resubmits;
 * the trainer approves; the admin corrects the label and issues it from the
 * AD15 Approval queue; the trainee then finds the certificate in T8. Runs
 * once, on desktop (sign-in codes are per account), and checks phone layouts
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

/** Signs a staff member in at the staff login with the emailed code and sets a password. */
async function signInAsTrainer(browser: Browser, email: string, password: string): Promise<Page> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const since = Date.now();
  await page.getByRole('button', { name: 'Continue' }).click();
  const code = /\b(\d{6})\b/.exec(await latestEmail(page, email, since, 'sign-in code'))![1]!;
  await page.getByLabel('6-digit verification code').fill(code);
  await expect(page).toHaveURL(/\/first-login$/, NAVIGATION);
  await page.getByLabel('New password').fill('Trainer2026x');
  await page.getByLabel('Confirm password').fill('Trainer2026x');
  await page.getByRole('button', { name: 'Continue to my dashboard' }).click();
  await expect(page).toHaveURL(/\/trainer\/requests$/, NAVIGATION);
  return page;
}

test('a trainee requests a certificate, the trainer reviews it and the admin issues it', async ({
  page,
  baseURL,
  browser,
}) => {
  test.setTimeout(180_000);
  const admin = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const traineeName = `Request Holder ${stamp}`;
  const trainerName = `Request Trainer ${stamp}`;
  const trainerEmail = `${E2E_CERTIFICATE_PREFIX}trainer-${stamp}@example.com`;

  // A Frontend Development trainer, invited by the admin.
  const since = Date.now();
  const invited = await admin.post('/api/admin/trainers', {
    data: {
      name: trainerName,
      email: trainerEmail,
      subjects: [
        { programId: await programIdBySlug('frontend-development'), levelCode: null, track: null },
      ],
    },
  });
  expect(invited.status()).toBe(201);
  const trainerId = ((await invited.json()) as { trainer: { id: string } }).trainer.id;
  const trainerPassword = /Temporary password:?\s*(\S+)/.exec(
    await latestEmail(page, trainerEmail, since, 'trainer account'),
  )![1]!;

  // The trainee signs in; nothing to request until staff mark the program completed.
  const memberId = await signInAsNewTrainee(page, {
    fullName: traineeName,
    email: `${E2E_CERTIFICATE_PREFIX}${stamp}@example.com`,
  });
  await page.goto('/trainee/certificates?tab=requests');
  await expect(page.getByRole('link', { name: 'Request certificate' })).toHaveCount(0);

  const found = await admin.get(`/api/admin/certificates/candidates?q=${memberId}`);
  const [person] = (
    (await found.json()) as {
      candidates: { traineeId: string; enrolments: { enrolmentId: string }[] }[];
    }
  ).candidates;
  const enrolmentId = person!.enrolments[0]!.enrolmentId;
  // Whichever trainer the new account got, this test's trainer reviews it.
  expect(
    (
      await admin.post('/api/admin/trainer-assignments', {
        data: { enrolmentIds: [enrolmentId], trainerId, reason: 'Test setup' },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await admin.post(
        `/api/admin/trainees/${person!.traineeId}/enrolments/${enrolmentId}/complete`,
        { data: { completedOn: '2026-12-01' } },
      )
    ).status(),
  ).toBe(200);

  // T9: the form, its checks, then the submitted state.
  await page.reload();
  await page.getByRole('link', { name: 'Request certificate' }).click();
  await expect(page).toHaveURL(/\/trainee\/certificates\/request$/, NAVIGATION);
  await expect(page.getByLabel('Trainee ID')).toHaveValue(memberId);
  await page.getByRole('button', { name: 'Request certificate' }).click();
  await expect(page.getByText(/Check the highlighted fields/)).toBeVisible();
  // The account was created today; the training started earlier than the completion date.
  await page.getByLabel(/^Start date/).fill('2026-09-01');
  await page.getByLabel(/^Project name/).fill('Remera Farmers Market');
  await page.getByLabel(/^Project description/).fill('A responsive site for market vendors.');
  await page.getByLabel(/^What did you accomplish/).fill('Finished all ten modules.');
  await page.getByLabel(/^I confirm that I have completed/).check();
  await expect(page.getByText('Enter the project name.')).toHaveCount(0);
  await shot(page, 't9-request-form');
  await fitsPhone(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Request certificate' }).click();
  await expect(page).toHaveURL(/\/trainee\/certificates\/requests\/[\w-]+\?sent=1$/, NAVIGATION);
  await expect(page.getByRole('heading', { name: 'Certificate Request Submitted' })).toBeVisible();
  await expect(page.getByText('Certificate Request Status: Pending Review')).toBeVisible();
  const requestUrl = page.url().replace(/\?.*$/, '');
  await shot(page, 't9-request-submitted');

  // TR1: the trainer sees it in their queue (with the sidebar count) and asks for a change.
  const trainer = await signInAsTrainer(browser, trainerEmail, trainerPassword);
  await expect(trainer.getByRole('heading', { level: 1, name: 'Review queue' })).toBeVisible();
  await shot(trainer, 'tr1-review-queue');
  await trainer
    .getByRole('link', { name: `Review ${traineeName}’s request` })
    .first()
    .click();
  await expect(trainer.getByText('Remera Farmers Market')).toBeVisible(NAVIGATION);
  await shot(trainer, 'tr1-request-detail');
  await trainer.getByRole('button', { name: 'Request changes' }).click();
  const changes = trainer.getByRole('dialog', { name: 'Request changes' });
  await changes.getByRole('button', { name: 'Send back' }).click();
  await expect(changes.getByText('Write a note so they know what to change.')).toBeVisible();
  await changes.getByLabel(/^Note/).fill('Please add the live link to your project.');
  await changes.getByRole('button', { name: 'Send back' }).click();
  await expect(trainer.getByText('Sent back for changes.')).toBeVisible();
  await expect(trainer.getByText('No requests waiting')).toBeVisible(NAVIGATION);

  // The trainee sees the note, updates and resubmits.
  await page.goto(requestUrl);
  await expect(
    page.getByRole('note').getByText('Please add the live link to your project.'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Update request' }).click();
  await expect(page).toHaveURL(/\/edit$/, NAVIGATION);
  await page.getByLabel(/^Live project link/).fill('https://market.example.com');
  // They confirm the declaration again for what they changed.
  await page.getByLabel(/^I confirm that I have completed/).check();
  await page.getByRole('button', { name: 'Resubmit request' }).click();
  await expect(page).toHaveURL(/\?updated=1$/, NAVIGATION);
  await expect(page.getByText('Certificate Request Status: Pending Review')).toBeVisible();

  // The trainer approves with a staff-only note.
  await trainer.reload();
  await trainer
    .getByRole('link', { name: `Review ${traineeName}’s request` })
    .first()
    .click();
  await expect(trainer.getByRole('link', { name: 'market.example.com' })).toBeVisible(NAVIGATION);
  await trainer.getByLabel(/^Note to the admin/).fill('Completed every module on time.');
  await trainer.getByRole('button', { name: 'Approve for admin' }).click();
  await expect(trainer.getByText(/now with the admin for final approval/)).toBeVisible();
  await trainer.getByRole('link', { name: 'Reviewed' }).first().click();
  await expect(trainer.getByText(traineeName).first()).toBeVisible(NAVIGATION);
  await trainer.context().close();

  // The trainee doesn't see the staff-only note.
  await page.reload();
  await expect(page.getByText('Certificate Request Status: Pending Approval')).toBeVisible();
  await expect(page.getByText('Completed every module on time.')).toHaveCount(0);

  // AD15 Approval queue: the trainer's note, a corrected label, then issue.
  const adminPage = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await adminPage.goto('/admin/certificates?tab=queue');
  await adminPage
    .getByRole('link', { name: new RegExp(traineeName) })
    .first()
    .click();
  await expect(adminPage.getByText('Completed every module on time.')).toBeVisible(NAVIGATION);
  await adminPage.getByLabel(/^Program label/).fill('Training Program / Frontend Web Development');
  await expect(
    adminPage.frameLocator('iframe').getByText('Training Program / Frontend Web Development'),
  ).toBeVisible(NAVIGATION);
  await shot(adminPage, 'ad15-approval-queue');
  await adminPage.getByRole('button', { name: 'Approve and issue' }).click();
  await expect(adminPage.getByText(/Certificate issued and emailed/)).toBeVisible(NAVIGATION);
  await adminPage.context().close();

  // T8: the certificate is there under the trainee's ID, and the request shows Issued.
  await page.reload();
  await expect(page.getByText('Certificate Request Status: Issued')).toBeVisible();
  await page.getByRole('link', { name: 'View certificate' }).click();
  await expect(page.getByText('Training Program / Frontend Web Development').first()).toBeVisible(
    NAVIGATION,
  );
  await expect(page).toHaveURL(/\/trainee\/certificates\/[\w-]+$/);
  await expect(page.getByRole('main').getByText(memberId).first()).toBeVisible();
  await admin.dispose();
});
