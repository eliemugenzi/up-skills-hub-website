import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { latestEmail } from './mailpit';

/*
 * AD4 Task approvals, AD6 Payments and AD11 Fees (FR-ADM-04, FR-ADM-05)
 * against the test API. An approved employer posts and pays (simulated) for
 * three tasks through the API; the admin then approves one, rejects one (its
 * fee is refunded automatically), refunds the third from AD6, and changes the
 * minimum posting fee (restored afterwards). Admin sign-in codes are per
 * account, so this runs once, on desktop.
 */

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

const PASSWORD = 'EmployerTest2026';
const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const titles = {
  approve: `Ad4 Website ${stamp}`,
  reject: `Ad4 Logo ${stamp}`,
  refund: `Ad6 Dashboard ${stamp}`,
};

/** Signs up, gets approved by the admin (the page's session) and signs in as a new employer. */
async function newEmployer(page: Page, baseURL: string): Promise<APIRequestContext> {
  const email = `ad4-${stamp}@example.com`;
  const requested = await page.request.post('/api/employers/register', {
    data: {
      accountType: 'COMPANY',
      name: `Ad4 Employer ${stamp}`,
      contactPerson: 'Ad4 Tester',
      email,
      phone: '0788 412 900',
      tin: '',
      companyWebsite: '',
      description: 'Automated AD4 employer; its tasks are reviewed by the same test.',
      consent: true,
    },
  });
  expect(requested.status()).toBe(201);
  const list = await page.request.get(
    `/api/admin/employers?status=PENDING&q=${encodeURIComponent(email)}`,
  );
  const { employers } = (await list.json()) as { employers: { id: string; email: string }[] };
  const id = employers.find((employer) => employer.email === email)!.id;
  const since = Date.now();
  expect((await page.request.post(`/api/admin/employers/${id}/approve`)).status()).toBe(200);
  const temporary = /Temporary password: (\S+)/.exec(await latestEmail(page, email, since))![1]!;

  const employer = await request.newContext({ baseURL });
  const login = await employer.post('/api/auth/login/employer', {
    data: { email, password: temporary },
  });
  expect(login.status()).toBe(200);
  expect(
    (await employer.post('/api/auth/password', { data: { newPassword: PASSWORD } })).status(),
  ).toBe(200);
  return employer;
}

/** Posts a task and pays its fee by simulated MTN MoMo; returns the payment reference. */
async function postAndPay(employer: APIRequestContext, title: string, skillIds: string[]) {
  const created = await employer.post('/api/employer/tasks', {
    multipart: {
      data: JSON.stringify({
        title,
        description: 'An automated AD4 task with enough words to pass the description check.',
        skillIds,
        budgetRwf: 300_000,
        deadlineKind: 'DAYS',
        deadlineDays: 14,
        deadlineDate: null,
        keepAttachments: [],
      }),
    },
  });
  expect(created.status()).toBe(201);
  const { task } = (await created.json()) as { task: { id: string } };
  const started = await employer.post(`/api/employer/tasks/${task.id}/payments`, {
    data: { method: 'MTN_MOMO', phone: '0788412905' },
  });
  expect(started.status()).toBe(201);
  const { payment } = (await started.json()) as { payment: { id: string; reference: string } };
  const paid = await employer.post(`/api/employer/payments/${payment.id}/simulate`, {
    data: { answer: 'APPROVE' },
  });
  expect(paid.status()).toBe(200);
  return payment.reference;
}

let references: Record<keyof typeof titles, string>;

test('an employer posts and pays for three tasks', async ({ page, baseURL }) => {
  const employer = await newEmployer(page, baseURL!);
  const { skills } = (await (await employer.get('/api/skills')).json()) as {
    skills: { id: string }[];
  };
  const skillIds = skills.slice(0, 2).map((skill) => skill.id);
  references = {
    approve: await postAndPay(employer, titles.approve, skillIds),
    reject: await postAndPay(employer, titles.reject, skillIds),
    refund: await postAndPay(employer, titles.refund, skillIds),
  };
  await employer.dispose();
});

test('an admin approves one task and rejects another with a refund', async ({ page }) => {
  await page.goto('/admin');
  await page
    .getByRole('link', { name: /^Task approvals/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/tasks$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Task approvals' })).toBeVisible();
  await page.getByLabel('Search tasks').fill(stamp);
  await expect(page).toHaveURL(new RegExp(`q=${stamp}`));
  const table = page.getByRole('table', { name: 'Tasks' });
  await expect(table.getByRole('row')).toHaveCount(4);

  // Approve: the detail page shows the paid, simulated fee; confirm in a dialog.
  await table.getByRole('link', { name: `Review ${titles.approve}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: titles.approve })).toBeVisible();
  await expect(page.getByText(references.approve)).toBeVisible();
  await expect(page.getByText('Simulated payment: no money was charged.')).toBeVisible();
  await page.getByRole('button', { name: 'Approve and publish' }).click();
  const approve = page.getByRole('dialog');
  await approve.getByRole('button', { name: 'Approve and publish' }).click();
  await expect(page.getByText(`“${titles.approve}” is live.`, { exact: false })).toBeVisible();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  await expect(page.getByText('Reviewed by')).toBeVisible();

  // Reject: a reason is required; the fee is refunded automatically.
  await page.goto(`/admin/tasks?q=${stamp}`);
  await page
    .getByRole('link', { name: `Review ${titles.reject}` })
    .first()
    .click();
  await page.getByRole('button', { name: 'Reject' }).click();
  const reject = page.getByRole('dialog');
  await expect(reject.getByText(/3,000 RWF posting fee will be refunded/)).toBeVisible();
  await reject.getByRole('button', { name: 'Reject and refund' }).click();
  await expect(reject.getByText('Choose a reason.')).toBeVisible();
  await reject.getByLabel('The description is unclear').check();
  await reject.getByLabel(/Message to the employer/).fill('Please list the five pages.');
  await reject.getByRole('button', { name: 'Reject and refund' }).click();
  await expect(
    page.getByText(`“${titles.reject}” was rejected and its fee refunded.`),
  ).toBeVisible();
  await expect(page.getByText('Please list the five pages.')).toBeVisible();
  await expect(page.getByText('Refunded', { exact: true })).toBeVisible();

  // Each lands in its own tab.
  await page.goto(`/admin/tasks?tab=rejected&q=${stamp}`);
  await expect(page.getByRole('table', { name: 'Tasks' }).getByText(titles.reject)).toBeVisible();
});

test('an admin sees the payments and refunds one from AD6', async ({ page }) => {
  await page.goto('/admin/payments');
  await expect(page.getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible();
  await expect(page.getByText('Payments are simulated: no money is charged.')).toBeVisible();
  await expect(page.getByText('Fees collected')).toBeVisible();

  await page.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Refunded' }).click();
  await expect(page).toHaveURL(/status=refunded/);
  const table = page.getByRole('table', { name: 'Payments' });
  await expect(table.getByText(references.reject)).toBeVisible();
  await expect(table.getByText(references.approve)).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Paid' }).click();
  await expect(page).toHaveURL(/status=paid/);
  // A live task's fee can't be refunded; the one still in review can.
  await expect(table.getByText(references.approve)).toBeVisible();
  await expect(page.getByRole('button', { name: `Refund ${references.approve}` })).toHaveCount(0);
  await page.getByRole('button', { name: `Refund ${references.refund}` }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Duplicate payment').check();
  await dialog.getByRole('button', { name: 'Refund' }).click();
  await expect(page.getByText(`${references.refund} was refunded.`)).toBeVisible();
  await expect(table.getByText(references.refund)).toHaveCount(0);

  const csv = await page.request.get('/api/admin/payments/export?status=REFUNDED');
  expect(csv.headers()['content-type']).toMatch(/text\/csv/);
  expect(await csv.text()).toContain(references.refund);
});

test('an admin changes the minimum posting fee and sees it in the history', async ({ page }) => {
  await page.goto('/admin/settings/fees');
  await expect(page.getByText('A 300,000 RWF task costs 3,000 RWF to post.')).toBeVisible();
  const minimum = page.getByLabel(/Minimum posting fee \(RWF\)/);
  const before = await minimum.inputValue();
  try {
    await minimum.fill('600');
    await page.getByRole('button', { name: 'Save changes' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Minimum posting fee')).toBeVisible();
    await expect(dialog.getByText('600 RWF')).toBeVisible();
    await dialog.getByRole('button', { name: 'Confirm change' }).click();
    await expect(page.getByText('Fee settings saved.')).toBeVisible();
    const history = page.getByRole('table', { name: 'Fee setting changes' });
    await expect(history.getByRole('row').nth(1)).toContainText('Minimum posting fee');
    await expect(history.getByRole('row').nth(1)).toContainText('600 RWF');
  } finally {
    // Other specs post tasks with the default fee rules.
    const current = (await (await page.request.get('/api/admin/settings/fees')).json()) as {
      fees: { feePercent: number; minimumFeeRwf: number; minimumBudgetRwf: number };
    };
    await page.request.put('/api/admin/settings/fees', {
      data: { ...current.fees, minimumFeeRwf: Number(before) },
    });
  }
});
