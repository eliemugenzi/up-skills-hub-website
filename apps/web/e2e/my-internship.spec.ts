import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { fitsPhone, shot } from './marketplace-helpers';
import { signInAsNewTrainee } from './trainee-session';

/*
 * I2 My internship (FR-INT-01), on the test database. A new intern waits for
 * a project; staff set the level, mentor, project and deliverables; the
 * intern submits work, staff ask for changes, the intern resubmits and staff
 * approve; then staff record the mentorship fee.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const NAVIGATION = { timeout: 20_000 };
const tag = Array.from({ length: 6 }, () =>
  String.fromCharCode(97 + Math.floor(Math.random() * 26)),
).join('');
const NAME = `Intern${tag} Ingabire`;
const EMAIL = `i2-${tag}@example.com`;
const MENTOR = `Mentor${tag} Ndayambaje`;
const PDF = {
  name: 'ledger-audit.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n%i2\n'),
};

test('staff set up an internship; the intern submits work and it is reviewed', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const adminApi = await request.newContext({ baseURL, storageState: ADMIN_STATE });

  // A mentor on the team (hidden from About, so other specs don't see it).
  const mentorForm = {
    data: JSON.stringify({
      name: MENTOR,
      role: 'Business & Operations Mentor',
      linkedinUrl: '',
      email: `mentor-${tag}@example.com`,
      visible: false,
    }),
  };
  expect((await adminApi.post('/api/admin/team', { multipart: mentorForm })).status()).toBe(201);

  const memberId = await signInAsNewTrainee(page, {
    fullName: NAME,
    email: EMAIL,
    internship: true,
  });
  expect(memberId).toMatch(/^USH-\d{4}-INT-ICT-\d{4}$/);
  const list = (await (
    await adminApi.get(`/api/admin/trainees?q=${encodeURIComponent(memberId)}`)
  ).json()) as { trainees: { id: string; memberId: string }[] };
  const traineeId = list.trainees.find((row) => row.memberId === memberId)!.id;

  // I2 before staff have filled anything in.
  await page.getByRole('link', { name: 'My internship' }).first().click();
  await expect(page).toHaveURL(/\/trainee\/internship$/, NAVIGATION);
  await expect(page.getByRole('heading', { level: 1, name: 'My internship' })).toBeVisible(
    NAVIGATION,
  );
  await expect(page.getByRole('heading', { name: 'Academic Internship' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Your mentor will assign your project after orientation' }),
  ).toBeVisible();
  await expect(page.getByText('Up Skills Hub will introduce your mentor soon.')).toBeVisible();
  await shot(page, 'i2-waiting');

  // Staff: the Internship tab on the intern's page.
  const admin = await browser.newPage({ storageState: ADMIN_STATE });
  await admin.goto(`/admin/trainees/${traineeId}?tab=internship`);
  const panel = admin.getByRole('region', { name: 'Academic Internship' });
  await expect(panel).toBeVisible(NAVIGATION);
  await panel.getByRole('combobox', { name: 'Level' }).click();
  await admin.getByRole('option', { name: /University/ }).click();
  await panel.getByLabel(/^Length/).fill('3');
  await panel.getByRole('combobox', { name: 'Mentor' }).click();
  await admin.getByRole('option', { name: new RegExp(MENTOR) }).click();
  await panel.getByLabel(/^Next meeting/).fill('Wed 30 Dec, 10:00');
  await panel
    .getByRole('textbox', { name: /^Project(?! description)/ })
    .fill('Digital record-keeping for a Kigali cooperative');
  await panel.getByLabel(/^Project description/).fill('A spreadsheet ledger and payout tracker.');
  await panel.getByRole('button', { name: 'Save details' }).click();
  await expect(panel.getByText('Internship details saved.')).toBeVisible(NAVIGATION);

  for (const title of ['Workflow & ledger audit', 'Payout workbook']) {
    await panel.getByLabel(/^Deliverable/).fill(title);
    await panel.getByRole('button', { name: 'Add deliverable' }).click();
    await expect(panel.getByText(new RegExp(`\\d\\. ${title}`))).toBeVisible(NAVIGATION);
  }
  await shot(admin, 'i2-admin');

  // The intern sees the project, mentor and fee, and submits the first deliverable.
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Digital record-keeping for a Kigali cooperative' }),
  ).toBeVisible(NAVIGATION);
  await expect(page.getByRole('heading', { name: MENTOR })).toBeVisible();
  await expect(page.getByRole('link', { name: `Email ${MENTOR}` })).toHaveAttribute(
    'href',
    `mailto:mentor-${tag}@example.com`,
  );
  await expect(page.getByText('Based on your recommendation letter: 3 months')).toBeVisible();
  await expect(page.getByText('35,000 RWF')).toBeVisible();

  await page.getByRole('button', { name: 'Submit a deliverable' }).click();
  const dialog = page.getByRole('dialog', { name: 'Submit a deliverable' });
  await dialog.locator('#deliverable-file').setInputFiles(PDF);
  await dialog.getByLabel(/Note for your mentor/).fill('First draft of the audit.');
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByText('Submitted. Your mentor has been told.')).toBeVisible(NAVIGATION);
  await expect(page.getByText('Your file: ledger-audit.pdf', { exact: false })).toBeVisible(
    NAVIGATION,
  );

  // Staff ask for changes: a comment is required.
  await admin.reload();
  await panel.getByRole('button', { name: 'Review Workflow & ledger audit' }).click();
  const review = admin.getByRole('dialog');
  await review.getByRole('button', { name: 'Ask for changes' }).click();
  await expect(review.getByText('Say what needs to change.')).toBeVisible(NAVIGATION);
  await review.getByLabel(/Comment for the intern/).fill('Add the member payout sheet.');
  await review.getByRole('button', { name: 'Ask for changes' }).click();
  await expect(review).toBeHidden(NAVIGATION);

  // The intern sees the comment and resubmits.
  await page.reload();
  await expect(page.getByText('Changes requested').first()).toBeVisible(NAVIGATION);
  await expect(page.getByText('Mentor: Add the member payout sheet.')).toBeVisible();
  await page.getByRole('button', { name: 'Submit a deliverable' }).click();
  await expect(dialog.getByText('This replaces the file you sent before.')).toBeVisible();
  await dialog.locator('#deliverable-file').setInputFiles({ ...PDF, name: 'ledger-audit-v2.pdf' });
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByText('Your file: ledger-audit-v2.pdf', { exact: false })).toBeVisible(
    NAVIGATION,
  );

  // Staff approve and record the mentorship fee.
  await admin.reload();
  await panel.getByRole('button', { name: 'Review Workflow & ledger audit' }).click();
  await review.getByRole('button', { name: 'Approve' }).click();
  await expect(review).toBeHidden(NAVIGATION);
  await panel.getByRole('button', { name: 'Record payment' }).click();
  const fee = admin.getByRole('dialog', { name: 'Record the mentorship fee' });
  await fee.getByLabel(/Payment reference|Reference/).fill(`MP${tag}`);
  await fee.getByRole('button', { name: /Record/ }).click();
  await expect(fee).toBeHidden(NAVIGATION);
  await expect(panel.getByText('Paid', { exact: true })).toBeVisible(NAVIGATION);

  await page.reload();
  await expect(page.getByText('Approved').first()).toBeVisible(NAVIGATION);
  await expect(page.getByRole('button', { name: 'Submit a deliverable' })).toBeVisible();
  await shot(page, 'i2-in-progress');
  await fitsPhone(page);
  await admin.close();
});
