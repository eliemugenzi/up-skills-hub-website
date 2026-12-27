import { expect, type Page } from '@playwright/test';
import { latestEmail } from './mailpit';

const NEW_PASSWORD = 'EmployerTest2026';

/**
 * Needs an admin session: sends the public employer sign-up request,
 * approves it through the admin API, reads the emailed temporary password
 * from Mailpit, then signs in as the employer and sets a new password.
 * Leaves the page signed in as the employer on their dashboard.
 */
export async function signInAsNewEmployer(
  page: Page,
  { name, email }: { name: string; email: string },
): Promise<void> {
  const requested = await page.request.post('/api/employers/register', {
    data: {
      accountType: 'COMPANY',
      name,
      contactPerson: 'E2E Employer',
      email,
      phone: '0788 412 900',
      tin: '',
      companyWebsite: '',
      description: 'Automated test employer; approved by the same test.',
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
  const password = /Temporary password: (\S+)/.exec(await latestEmail(page, email, since))![1]!;

  await page.context().clearCookies();
  await page.goto('/login?as=employer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Continue to my dashboard' }).click();
  await expect(page).toHaveURL(/\/employer$/);
}
