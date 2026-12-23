import { expect, test } from '@playwright/test';
import { removeInboxMessagesFrom } from './test-admin';

// The form now really sends to the API (AD10 Inbox); remove what it stored.
test.afterAll(removeInboxMessagesFrom('test@example.com'));

test('contact page shows click-to-call, email and the map', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Call / })).toHaveAttribute('href', /^tel:\+?\d+$/);
  await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible();
  const map = page.locator('iframe[title="Map showing the Up Skills Hub campus"]');
  await expect(map).toHaveAttribute('loading', 'lazy');
});

test('contact form validates, then sends and shows the success state', async ({ page }) => {
  await page.goto('/contact');
  const send = page.getByRole('button', { name: 'Send message' });

  await send.click();
  await expect(page.getByText('Enter your name.')).toBeVisible();
  await expect(page.getByLabel(/^Name/)).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel(/^Name/).fill('Test Person');
  await page.getByLabel(/^Email/).fill('test@example.com');
  await page.getByLabel(/^Subject/).fill('Course enquiry');
  await page.getByLabel(/^Message/).fill('When does the next intake start?');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await send.click();

  const success = page.getByRole('heading', { name: 'Message sent' });
  await expect(success).toBeVisible();
  await expect(success).toBeFocused();
  await expect(
    page.getByText('Thank you for getting in touch. Our team will get back to you shortly.'),
  ).toBeVisible();
});
