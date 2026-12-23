import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * AD3 Employer approvals (FR-ADM-02) against the real API and the development
 * database: two employers send the public sign-up request; an Admin approves
 * one (its login details are emailed and work), rejects the other with a
 * reason (emailed), then deactivates and reactivates the approved one. Each
 * request ends approved or rejected, so no test data is left pending. Admin
 * sign-in codes are per account, so this runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

async function requestAccount(page: Page, name: string, email: string) {
  const response = await page.request.post('/api/employers/register', {
    data: {
      accountType: 'COMPANY',
      name,
      contactPerson: 'Ad3 Tester',
      email,
      phone: '0788 412 900',
      tin: '104892310',
      companyWebsite: 'https://example.com',
      description: 'Automated AD3 request; it is approved or rejected by the same test.',
      consent: true,
    },
  });
  expect(response.status()).toBe(201);
}

test('an admin approves one request, rejects another, then deactivates', async ({ page }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const approvedName = `Ad3 Approved ${stamp}`;
  const rejectedName = `Ad3 Rejected ${stamp}`;
  const approvedEmail = `ad3-ok-${stamp}@example.com`;
  const rejectedEmail = `ad3-no-${stamp}@example.com`;
  await requestAccount(page, approvedName, approvedEmail);
  await requestAccount(page, rejectedName, rejectedEmail);

  // The sidebar opens the Pending tab; the search finds both requests.
  await page.goto('/admin');
  await page
    .getByRole('link', { name: /^Employers/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/employers$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Employers' })).toBeVisible();
  await page.getByLabel('Search employers').fill(stamp);
  await expect(page).toHaveURL(new RegExp(`q=${stamp}`));

  // Approve: confirm, then the login details are emailed.
  const approvedCard = page.getByRole('article', { name: approvedName });
  await expect(approvedCard.getByText('+250 788 412 900')).toBeVisible();
  await approvedCard.getByRole('button', { name: 'Approve' }).click();
  const approveAt = Date.now();
  await page
    .getByRole('dialog', { name: `Approve ${approvedName}?` })
    .getByRole('button', { name: 'Approve and send' })
    .click();
  await expect(page.getByText(`${approvedName} is approved.`, { exact: false })).toBeVisible();
  expect(await latestEmail(page, approvedEmail, approveAt)).toContain('Temporary password');

  // Reject: a reason is required, then emailed.
  const rejectedCard = page.getByRole('article', { name: rejectedName });
  await rejectedCard.getByRole('button', { name: 'Reject' }).click();
  const reject = page.getByRole('dialog', { name: 'Reject employer request' });
  await reject.getByRole('button', { name: 'Reject request' }).click();
  await expect(reject.getByText(/at least 10 characters/)).toBeVisible();
  const reason = `We could not confirm the TIN for ${stamp}.`;
  await reject.getByLabel(/Reason/).fill(reason);
  const rejectAt = Date.now();
  await reject.getByRole('button', { name: 'Reject request' }).click();
  await expect(page.getByText(/was rejected and the reason emailed/)).toBeVisible();
  expect(await latestEmail(page, rejectedEmail, rejectAt)).toContain(reason);

  // The rejected tab shows the reason.
  await page.getByRole('link', { name: /^Rejected/ }).click();
  await expect(page.getByRole('row', { name: new RegExp(rejectedName) })).toContainText(reason);

  // Approved tab → the employer's page: deactivate, then reactivate.
  await page.getByRole('link', { name: /^Approved/ }).click();
  await page.getByRole('link', { name: `View ${approvedName}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: approvedName })).toBeVisible();
  await expect(page.getByText('Approved; login details emailed')).toBeVisible();
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await page
    .getByRole('dialog', { name: `Deactivate ${approvedName}?` })
    .getByRole('button', { name: 'Deactivate' })
    .click();
  await expect(page.getByText(`${approvedName} is deactivated`, { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText(`${approvedName} can log in again.`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resend login details' })).toBeVisible();
});
