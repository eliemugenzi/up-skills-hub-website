import { expect, test } from '@playwright/test';

test('internship page explains the programme and links to the application', async ({ page }) => {
  await page.goto('/internship');
  await expect(page).toHaveTitle(/Internship Program \| Up Skills Hub/);
  await expect(page.getByRole('heading', { level: 1, name: 'Internship Program' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How selection works' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Stories from our recent interns' }),
  ).toBeVisible();

  const apply = page.getByRole('main').getByRole('link', { name: 'Apply for Internship' });
  await expect(apply).toHaveCount(2);
  await expect(apply.first()).toHaveAttribute('href', '/internship/apply');
});
