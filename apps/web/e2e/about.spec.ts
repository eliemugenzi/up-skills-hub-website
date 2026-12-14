import { expect, test } from '@playwright/test';

test('about page shows mission, vision, achievements, approach, team and the CTA', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1, name: 'About Up Skills Hub' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Our Mission' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Our Vision' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Our Achievements' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Our Training Approach' }),
  ).toBeVisible();

  const team = page.locator('section', {
    has: page.getByRole('heading', { level: 2, name: 'Our Team' }),
  });
  await expect(team.getByRole('heading', { level: 3 }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Join Training', exact: true }).click();
  await expect(page).toHaveURL(/\/courses$/);
});
