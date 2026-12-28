import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * Ad7 Registrations (FR-ADM-07) against the real API and the development
 * database: a registration comes in from the website, the Admin records the
 * fee, confirms, and creates the account, whose ID is emailed (Mailpit).
 * Admin sign-in codes are per account, so this runs once, on desktop, and
 * checks the phone layout by resizing.
 */

// Both tests sign in as the same admin, and each code email must be the latest one.
test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

/** Sends a registration the way the website form does; returns the applicant's unique name. */
async function register(page: Page, { intern = false } = {}) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const fullName = `Ad7 Applicant ${stamp}`;
  const email = `ad7-${stamp}@example.com`;
  const data = {
    programs: intern ? [] : [{ slug: 'microsoft-excel-for-business', mode: 'ONSITE' }],
    academicInternship: intern,
    internshipTrack: intern ? 'BM' : null,
    fullName,
    email,
    phone: '0788 123 456',
    gender: 'FEMALE',
    country: 'RW',
    homeAddress: 'Remera, Gasabo, Kigali',
    institution: 'University of Rwanda',
    fieldOfStudy: 'Business',
    educationLevel: 'UNIVERSITY',
    hasLaptop: true,
    referralSource: 'WHATSAPP',
    message: 'Evening classes if possible.',
    feeTerms: true,
    consent: true,
  };
  const response = await page.request.post('/api/registrations', {
    multipart: { data: JSON.stringify(data) },
  });
  expect(response.status()).toBe(201);
  return { fullName, email };
}

test('an admin records the fee, confirms and creates the trainee account', async ({ page }) => {
  const { fullName, email } = await register(page);
  await page.goto('/admin');

  await page
    .getByRole('link', { name: /Registrations/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Registrations' })).toBeVisible();
  await page.getByLabel('Filter registrations').fill(fullName);
  await expect(page).toHaveURL(/[?&]q=/);
  await page.getByRole('link', { name: new RegExp(fullName) }).click();
  const detail = page.getByRole('article', { name: fullName });
  await expect(detail.getByText('Unverified')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Create trainee account' })).toBeDisabled();

  // Record payment: a MoMo payment needs its reference.
  await detail.getByRole('button', { name: /Record 5,000 RWF payment/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Record registration payment' });
  await expect(dialog.getByLabel(/Amount/)).toHaveValue('5000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter the payment reference.')).toBeVisible();
  await dialog.getByLabel('Reference').fill('MP261216.0812.K39104');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(detail.getByText('Verified', { exact: true })).toBeVisible();
  await expect(detail.getByText(/5,000 RWF · MTN MoMo · Ref MP261216\.0812\.K39104/)).toBeVisible();

  // Staff notes.
  await detail.getByLabel('Internal notes').fill('Morning cohort.');
  await detail.getByRole('button', { name: 'Save notes' }).click();
  await expect(detail.getByText('Notes saved.')).toBeVisible();

  await detail.getByRole('button', { name: 'Confirm registration' }).click();
  const create = detail.getByRole('button', { name: 'Create trainee account' });
  await expect(create).toBeEnabled();
  // SRD 5.2: the trainer choice spans the panel, readable on a phone too.
  const plan = detail.getByRole('region', { name: 'Trainer' });
  await expect(plan).toBeVisible();
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect((await plan.boundingBox())!.width).toBeGreaterThan(width === 360 ? 250 : 400);
    if (process.env.E2E_SHOTS) {
      await plan.screenshot({ path: `${process.env.E2E_SHOTS}/ad7-trainer-${width}.png` });
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  // FR-ID-01: the ID it will get, from the first program's code.
  const next = detail.getByText(/Next ID: USH-\d{4}-TRA-MEB-\d{4}/);
  await expect(next).toBeVisible();
  const expected = /USH-\d{4}-TRA-MEB-\d{4}/.exec((await next.textContent()) ?? '')![0];
  const since = Date.now();
  await create.click();
  const done = detail.getByText(
    /Account created\. Trainee ID (USH-\d{4}-TRA-[A-Z]{2,4}-\d{4}) was emailed to/,
  );
  await expect(done).toBeVisible();
  const memberId = /USH-\d{4}-TRA-[A-Z]{2,4}-\d{4}/.exec((await done.textContent()) ?? '')![0];
  expect(memberId).toBe(expected);
  expect(await latestEmail(page, email, since)).toContain(memberId);

  // It now sits under "Account created".
  await page.getByRole('link', { name: /^Account created/ }).click();
  await expect(page).toHaveURL(/status=account-created/);
  await expect(page.getByRole('link', { name: new RegExp(fullName) })).toContainText(
    'Account created',
  );
  // Opened fresh, it shows the account it led to.
  await page.reload();
  await expect(
    page.getByRole('article', { name: fullName }).getByText(`Account: ${memberId}`),
  ).toBeVisible();
});

test('an admin cancels a registration, and phones see the list then the detail', async ({
  page,
}) => {
  const { fullName } = await register(page, { intern: true });
  await page.goto('/admin');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/admin/registrations?track=internship&q=${encodeURIComponent(fullName)}`);

  // Phone: the list first, the detail on its own screen with a way back.
  await expect(page.getByRole('article', { name: fullName })).toBeHidden();
  await page.getByRole('link', { name: new RegExp(fullName) }).click();
  const detail = page.getByRole('article', { name: fullName });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Create intern account' })).toBeDisabled();
  await expect(detail.getByText('Business & Management (BM)')).toBeVisible();

  await detail.getByRole('button', { name: 'Cancel registration' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this registration?' });
  await dialog.getByLabel(/Reason/).fill('Registered twice.');
  await dialog.getByRole('button', { name: 'Cancel registration' }).click();
  await expect(dialog).toBeHidden();
  await expect(detail.getByText('This registration was cancelled.')).toBeVisible();

  await page.getByRole('link', { name: 'All registrations' }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});
