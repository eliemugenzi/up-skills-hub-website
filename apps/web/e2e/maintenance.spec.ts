import { expect, request, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { fitsPhone, shot } from './marketplace-helpers';

/*
 * S5 maintenance mode, on the test database. Runs in its own project after
 * every other spec (playwright.config.ts), because while it is on nobody but
 * admins gets through. It always switches maintenance off again.
 */

const NAVIGATION = { timeout: 20_000 };

test.afterAll(async ({ baseURL }) => {
  const adminApi = await request.newContext({ baseURL, storageState: ADMIN_STATE });
  await adminApi.put('/api/admin/settings/maintenance', {
    data: { enabled: false, until: null, notes: [] },
  });
  await adminApi.dispose();
});

test('an admin turns maintenance on; visitors see the page; admins keep access', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const admin = await browser.newPage({ storageState: ADMIN_STATE });
  await admin.goto('/admin/settings/maintenance');
  await expect(admin.getByRole('heading', { name: 'Maintenance mode' })).toBeVisible(NAVIGATION);
  await admin.getByRole('switch', { name: 'Maintenance mode' }).click();
  await admin.getByLabel(/Expected return/).fill(
    new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Africa/Kigali',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .format(new Date(Date.now() + 2 * 3_600_000))
      .replace(' ', 'T'),
  );
  await admin.getByRole('textbox', { name: 'Line 1' }).fill('Faster course search');
  await admin.getByRole('button', { name: 'Save' }).click();
  const confirm = admin.getByRole('dialog', { name: 'Turn on maintenance mode?' });
  await confirm.getByRole('button', { name: 'Turn it on' }).click();
  await expect(admin.getByText('Maintenance mode is on.', { exact: true })).toBeVisible(NAVIGATION);

  // A visitor: every page shows the maintenance page; the API refuses them.
  const visitor = await browser.newPage();
  // The proxy keeps the status for a few seconds.
  await expect(async () => {
    const response = await visitor.goto('/courses');
    expect(response?.status()).toBe(503);
  }).toPass({ timeout: 30_000 });
  await expect(
    visitor.getByRole('heading', { level: 1, name: "We're improving Up Skills Hub" }),
  ).toBeVisible();
  await expect(visitor.getByText(/Back in \d{2}:\d{2}:\d{2}/)).toBeVisible(NAVIGATION);
  await expect(visitor.getByText('Faster course search')).toBeVisible();
  const api = await request.newContext({ baseURL });
  expect((await api.get('/api/programs')).status()).toBe(503);
  await shot(visitor, 's5-maintenance');
  await fitsPhone(visitor);

  // Admins still browse the site and reach the dashboard.
  const response = await admin.goto('/courses');
  expect(response?.status()).toBe(200);
  await admin.goto('/admin/settings/maintenance');
  await expect(admin.getByText(/Everyone but admins sees the/)).toBeVisible(NAVIGATION);

  // Turning it off opens the site again.
  await admin.getByRole('switch', { name: 'Maintenance mode' }).click();
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByText('Saved. The site is open.')).toBeVisible(NAVIGATION);
  await expect(async () => {
    const back = await visitor.goto('/courses');
    expect(back?.status()).toBe(200);
  }).toPass({ timeout: 30_000 });
  await api.dispose();
  await admin.close();
});
