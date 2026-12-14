import { expect, test } from '@playwright/test';

test('home page shows the brand and the main heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Up Skills Hub' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('dashboards redirect logged-out visitors to the right login page', async ({ page }) => {
  await page.goto('/trainee');
  await expect(page).toHaveURL(/\/login\?next=%2Ftrainee$/);

  await page.goto('/admin/trainees');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Ftrainees$/);
});
