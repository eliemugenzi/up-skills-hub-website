import { expect, test } from '@playwright/test';

test('internship page explains the programme and links to the application', async ({ page }) => {
  await page.goto('/internship');
  await expect(page).toHaveTitle(/Academic Internship & Mentorship Program \| Up Skills Hub/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Academic Internship & Mentorship Program' }),
  ).toBeVisible();

  // Fees by level: a table from 640px, stacked cards below.
  await expect(page.getByRole('heading', { name: 'Internship levels & fees' })).toBeVisible();
  await expect(page.getByText('University students').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('35,000 RWF').filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/5,000 RWF registration fee/)).toBeVisible();

  const steps = page
    .getByRole('region', { name: 'How our internship works' })
    .getByRole('listitem');
  await expect(steps).toHaveCount(7);
  await expect(page.getByRole('heading', { name: 'What you will gain' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Available internship areas' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Our approach' })).toContainText('Get mentored');

  const apply = page.getByRole('main').getByRole('link', { name: 'Apply for Internship' });
  await expect(apply).toHaveCount(2);
  await expect(apply.first()).toHaveAttribute('href', '/register?track=internship');
});
