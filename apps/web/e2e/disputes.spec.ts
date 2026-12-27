import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewEmployer } from './employer-session';
import { applyingTrainee, fitsPhone, liveTask, shot } from './marketplace-helpers';

/*
 * AD14 Disputes & reviews and AD8 Reports (FR-HIR-07, FR-ADM-06,
 * FR-ADM-09), on the test database. The trainee opens a dispute; the admin
 * reads the thread and withdraws it, which returns the task to in progress;
 * the note reaches both sides. After completion the admin hides a review
 * and restores it, then checks the reports and exports a CSV.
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
const TITLE = `AD14 Site ${tag}`;
const COMPANY = `AD14 Employer ${tag}`;
const FIRST = `Dispute${tag}`;
const TRAINEE = { name: `${FIRST} Uwase`, email: `dispute-${tag}@example.com` };
const NOTE = 'Both agreed to extend the deadline by one week.';

test('a dispute is opened, read and resolved; a review is hidden; reports export', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const adminApi = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  await signInAsNewEmployer(page, { name: COMPANY, email: `ad14-${tag}@example.com` });
  const taskId = await liveTask(page.request, adminApi, TITLE);
  const trainee = await applyingTrainee(
    browser,
    page,
    adminApi,
    baseURL!,
    TRAINEE,
    taskId,
    280_000,
  );
  const { applicants } = (await (
    await page.request.get(`/api/employer/tasks/${taskId}/applicants`)
  ).json()) as { applicants: { id: string }[] };
  expect(
    (
      await page.request.post(`/api/employer/applications/${applicants[0]!.id}/hire`, {
        data: { agreedBudgetRwf: 290_000, deliveryDays: 10 },
      })
    ).status(),
  ).toBe(200);

  // T3 Active: the trainee opens a dispute.
  await trainee.goto('/trainee/jobs?tab=active');
  await trainee.getByRole('button', { name: 'Open a dispute' }).click();
  const dialog = trainee.getByRole('dialog', { name: 'Open a dispute' });
  await dialog.getByRole('button', { name: 'Open dispute' }).click();
  await expect(dialog.getByText('Choose a reason.')).toBeVisible();
  await dialog.getByRole('radio', { name: 'Payment not received' }).check();
  await dialog
    .getByRole('textbox', { name: /What happened/ })
    .fill('The employer asked for extra pages that were not in the brief.');
  await shot(trainee, 't3-dispute-dialog');
  await dialog.getByRole('button', { name: 'Open dispute' }).click();
  await expect(trainee.getByText('Dispute opened. Up Skills Hub will be in touch.')).toBeVisible(
    NAVIGATION,
  );
  await expect(trainee.getByRole('button', { name: 'Open a dispute' })).toHaveCount(0);

  // E4: the employer sees the line in words and the open dispute.
  await page.goto(`/employer/messages?task=${taskId}`);
  await expect(page.getByText(new RegExp(`${TRAINEE.name} opened a dispute`))).toBeVisible(
    NAVIGATION,
  );
  await expect(
    page
      .getByRole('complementary', { name: 'Task summary' })
      .getByText(/is open\. Up Skills Hub is reviewing it/),
  ).toBeVisible();
  await expect(page.getByText(/Messages\.eventLine/)).toHaveCount(0);

  // AD14: the admin finds it, reads the thread and withdraws it.
  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await admin.goto('/admin/disputes');
  await expect(admin.getByRole('heading', { level: 1, name: 'Disputes & reviews' })).toBeVisible(
    NAVIGATION,
  );
  const row = admin.getByRole('row', { name: new RegExp(TITLE) });
  await expect(row.getByText('Payment not received')).toBeVisible();
  await expect(row.getByText('Trainee')).toBeVisible();
  await shot(admin, 'ad14-disputes');
  await row.getByRole('link', { name: `Review the dispute about ${TITLE}` }).click();
  await expect(admin.getByRole('heading', { level: 1, name: TITLE })).toBeVisible(NAVIGATION);
  await expect(admin.getByText(/Case DSP-\d{4}-\d{3}/)).toBeVisible();
  await expect(admin.getByText(new RegExp(`${TRAINEE.name} opened a dispute`))).toBeVisible();
  await expect(admin.getByText('290,000 RWF')).toBeVisible();
  await admin.getByRole('button', { name: 'Resolve dispute' }).click();
  await expect(admin.getByText('Choose an outcome.')).toBeVisible();
  await admin.getByRole('radio', { name: /Withdrawn/ }).check();
  await admin.getByRole('textbox', { name: /Resolution note/ }).fill(NOTE);
  await shot(admin, 'ad14-dispute-detail');
  await admin.getByRole('button', { name: 'Resolve dispute' }).click();
  await expect(admin.getByText('Dispute resolved. Both people were emailed.')).toBeVisible(
    NAVIGATION,
  );
  await expect(admin.getByText('Task status now: In progress')).toBeVisible(NAVIGATION);

  // T4: the trainee sees the resolution and the note.
  await trainee.goto(`/trainee/messages?task=${taskId}`);
  await expect(trainee.getByText(/Up Skills Hub resolved the dispute/)).toBeVisible(NAVIGATION);
  await expect(trainee.getByText(NOTE).filter({ visible: true }).first()).toBeVisible();

  // Completed and rated (by API), then AD14 Reviews: hide and restore.
  expect(
    (
      await page.request.post(`/api/employer/tasks/${taskId}/complete`, {
        data: { delivered: true, amountRwf: 290_000, method: 'MTN_MOMO', paidOn: '2026-12-20' },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await page.request.post(`/api/ratings/tasks/${taskId}`, {
        data: { stars: 4, comment: `Call ${FIRST} on 0788 000 111 for more.`, tags: [] },
      })
    ).status(),
  ).toBe(201);
  await admin.goto('/admin/disputes/reviews');
  const card = admin.getByRole('listitem').filter({ hasText: `Call ${FIRST}` });
  await expect(card).toBeVisible(NAVIGATION);
  await expect(
    admin.getByText("Admins can hide a review but can't change its stars."),
  ).toBeVisible();
  await card.getByRole('button', { name: 'Hide review' }).click();
  await expect(card.getByText('Choose a reason first.')).toBeVisible();
  await card.getByRole('combobox', { name: `Reason for hiding the review by ${COMPANY}` }).click();
  await admin.getByRole('option', { name: 'Contains personal contact details' }).click();
  await card.getByRole('button', { name: 'Hide review' }).click();
  await expect(card.getByText('Hidden by admin')).toBeVisible(NAVIGATION);
  await expect(card.getByText('Reason: Contains personal contact details')).toBeVisible();
  await shot(admin, 'ad14-reviews');
  await card.getByRole('button', { name: 'Restore' }).click();
  await expect(card.getByText('Hidden by admin')).toHaveCount(0, NAVIGATION);

  // AD8: this month's figures include the task, and the CSV downloads.
  await admin.goto('/admin/reports');
  await expect(admin.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible(NAVIGATION);
  for (const title of [
    'Registrations',
    'Registrations by program',
    'New accounts',
    'Registration fees recorded',
    'Tasks posted, approved and completed',
    'Posting fees collected',
    'Average rating given to trainees',
    'Most requested skills in tasks',
  ]) {
    await expect(admin.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
  }
  await expect(
    admin.getByRole('table', { name: 'Tasks posted, approved and completed' }),
  ).toBeAttached();
  await shot(admin, 'ad8-reports');
  await fitsPhone(admin);
  await admin.getByRole('button', { name: 'Export (CSV)' }).click();
  const exportDialog = admin.getByRole('dialog', { name: 'Export reports' });
  await exportDialog.getByRole('checkbox', { name: 'Select all' }).uncheck();
  await exportDialog.getByRole('checkbox', { name: 'Most requested skills in tasks' }).check();
  await shot(admin, 'ad8-export');
  const download = admin.waitForEvent('download');
  await exportDialog.getByRole('link', { name: 'Download' }).click();
  expect((await download).suggestedFilename()).toMatch(/^up-skills-hub-report-.*\.csv$/);

  await admin.goto('/admin/reports?period=custom&from=2026-12-10');
  await expect(admin.getByText(/Choose a start and end date/)).toBeVisible(NAVIGATION);
});
