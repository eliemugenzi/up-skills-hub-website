import { expect, test } from '@playwright/test';

test.describe('P1 Home', () => {
  test('shows the hero, every home section and one h1', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Up Skills Hub/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Real Job Opportunities');
    await expect(page.getByRole('link', { name: 'Explore Programs' })).toHaveAttribute(
      'href',
      '/courses',
    );
    await expect(page.getByText('610+', { exact: true })).toBeVisible();
    for (const name of [
      'From classroom learning to paid digital work',
      'Programs',
      'Academic Internship & Mentorship',
      'Hire trained talent in 4 steps',
      'Digital solutions for growing businesses',
      'Ready to grow?',
    ]) {
      await expect(
        page.getByRole('main').getByRole('heading', { level: 2, name, exact: true }),
      ).toBeVisible();
    }
    // "Graduates building Rwanda's digital future" shows only once an admin
    // features stories (AD12); admin-stories.spec.ts covers it.
  });

  test('shows six programs, filters them by category tab and links to all programs', async ({
    page,
  }) => {
    await page.goto('/');
    const programs = page.locator('#courses');
    await expect(programs.getByRole('article')).toHaveCount(6);
    await expect(programs.getByRole('link', { name: 'View all 42 programs' })).toHaveAttribute(
      'href',
      '/courses',
    );

    const tabs = programs.getByRole('navigation', { name: 'Program categories' });
    await expect(tabs.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page');
    const second = tabs.getByRole('link').nth(1);
    const label = (await second.textContent()) ?? '';
    await second.click();
    await expect(page).toHaveURL(/\?category=[a-z-]+/);
    await expect(tabs.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    await expect(
      programs.getByRole('article').or(programs.getByText(/No programs/)),
    ).not.toHaveCount(0);
  });

  test('searches programs from the home page', async ({ page }) => {
    await page.goto('/');
    const search = page.locator('#courses').getByRole('searchbox', { name: 'Search programs' });
    await search.fill('quickbooks');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/courses\?q=quickbooks/);
    await expect(page.getByRole('link', { name: /^View program: / }).first()).toHaveAttribute(
      'aria-label',
      'View program: Accounting, Bookkeeping & Taxation with QuickBooks',
    );
  });

  test('shows internship fees by level', async ({ page }) => {
    await page.goto('/');
    const fees = page.getByRole('table', { name: 'Internship fees by level' });
    await expect(fees).toBeVisible();
    await expect(fees.getByRole('row')).not.toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Apply for Internship' })).toHaveAttribute(
      'href',
      '/register?track=internship',
    );
  });

  test('has no horizontal scroll', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('site header', () => {
  test('desktop shows the full navigation with Home marked as current', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the full menu shows from 1280px');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link')).toHaveCount(9);
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('banner').getByRole('link', { name: 'Hire Talent' })).toBeVisible();
  });

  test('mobile menu opens, lists every link and closes with Escape', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-360', 'the hamburger shows below 1280px');
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Hire Talent' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Register / Join Training' })).toBeVisible();
    await expect(menu.getByRole('navigation').getByRole('link')).toHaveCount(9);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });
});

test('dashboards redirect logged-out visitors to the right login page', async ({ page }) => {
  await page.goto('/trainee');
  await expect(page).toHaveURL(/\/login\?next=%2Ftrainee$/);

  await page.goto('/admin/trainees');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Ftrainees$/);
});

test('home shows the partner logos', async ({ page }) => {
  await page.goto('/');
  const partners = page.locator('section', {
    has: page.getByRole('heading', { level: 2, name: 'Our partners' }),
  });
  await expect(partners.getByRole('img')).toHaveCount(11);
});
