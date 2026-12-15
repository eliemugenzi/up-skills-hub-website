import { expect, test } from '@playwright/test';

test('about page shows mission, vision, achievements, approach, team and the CTA', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1, name: 'About Up Skills Hub' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Our Mission' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Our Vision' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Measurable impact across Rwanda' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'How we turn learners into professionals' }),
  ).toBeVisible();

  const team = page.locator('section', {
    has: page.getByRole('heading', { level: 2, name: 'Meet the mentors and builders' }),
  });
  await expect(team.getByRole('heading', { level: 3 }).first()).toBeVisible();

  await expect(page.getByRole('link', { name: 'Hire Our Talent', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Join Training', exact: true }).click();
  await expect(page).toHaveURL(/\/courses$/);
});
