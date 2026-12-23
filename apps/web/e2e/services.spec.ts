import { expect, test } from '@playwright/test';
import { removeInboxMessagesFrom } from './test-admin';

// The form now really sends to the API (AD10 Inbox); remove what it stored.
test.afterAll(removeInboxMessagesFrom('test@example.com'));

test('services page lists each service with an anchor', async ({ page }) => {
  await page.goto('/services');
  await expect(page).toHaveTitle(/Our Services \| Up Skills Hub/);
  await expect(page.getByRole('heading', { level: 1, name: 'Our Services' })).toBeVisible();
  await expect(page.locator('section#training')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Request this service/ }).first()).toBeVisible();
});

test('a service card opens the request dialog, which sends a request', async ({ page }) => {
  await page.goto('/services');
  await page.getByRole('link', { name: 'Request this service: IT Support' }).click();
  await expect(page).toHaveURL(/\/services\?request=it-support$/);

  const dialog = page.getByRole('dialog', { name: 'Request a Service' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/^Service/)).toHaveValue('it-support');

  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(dialog.getByText('Enter your full name.')).toBeVisible();

  await dialog.getByLabel(/^Full name/).fill('Test Person');
  await dialog.getByLabel(/^Phone/).fill('078 123 4567');
  await dialog.getByLabel(/^Email/).fill('test@example.com');
  await dialog.getByLabel(/^Describe what you need/).fill('Office Wi-Fi setup for 12 people.');
  await dialog.getByLabel(/^Approximate budget/).fill('300000');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Send request' }).click();

  await expect(dialog.getByRole('heading', { name: 'Request sent' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(dialog).toBeHidden();
  // Closing replaces the URL after a server render, which is slow while the dev server compiles.
  await expect(page).toHaveURL(/\/services$/, { timeout: 15_000 });
});

test('the request dialog opens from a deep link and closes with Escape', async ({ page }) => {
  await page.goto('/services?request=training');
  const dialog = page.getByRole('dialog', { name: 'Request a Service' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/services$/);
});

test('an unknown service does not open the dialog', async ({ page }) => {
  await page.goto('/services?request=not-a-service');
  await expect(page.getByRole('heading', { level: 1, name: 'Our Services' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('services page shows the partner logos', async ({ page }) => {
  await page.goto('/services');
  const partners = page.locator('section', {
    has: page.getByRole('heading', { level: 2, name: 'Our partners' }),
  });
  await expect(partners.getByRole('img')).toHaveCount(11);
  await expect(partners.getByRole('img', { name: 'CL NET' })).toBeVisible();
  await expect(partners.getByRole('img', { name: 'Tsinda Media' })).toBeVisible();
  await expect(
    partners.getByRole('img', { name: 'Adventist University of Central Africa (AUCA)' }),
  ).toBeAttached();
});
