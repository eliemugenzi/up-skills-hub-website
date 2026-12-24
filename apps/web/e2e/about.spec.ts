import { expect, test } from '@playwright/test';

test('about page shows mission, vision, achievements, approach and the CTA', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1, name: 'About Up Skills Hub' })).toBeVisible();
  const founded = page.getByText(/was founded in November 2024 by/);
  await expect(founded).toBeVisible();
  await expect(founded.locator('strong')).toHaveText(['Up Skills Hub', 'Clarisse Uwizeyimana']);
  await expect(page.getByRole('heading', { level: 2, name: 'Our Mission' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Our Vision' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Measurable impact across Rwanda' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'How we turn learners into professionals' }),
  ).toBeVisible();

  // The team section depends on who admins add (AD9); admin-site-content.spec covers it.

  await expect(page.getByRole('link', { name: 'Hire Our Talent', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Join Training', exact: true }).click();
  await expect(page).toHaveURL(/\/courses$/);
});
