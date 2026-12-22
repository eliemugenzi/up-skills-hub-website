import { expect, test, type Page } from '@playwright/test';

// The results count. Matched by its text because the Next.js dev indicator
// adds its own role="status" ("Rendering...") while a page compiles.
const resultCount = (page: Page) => page.getByRole('status').filter({ hasText: /programs/ });

test.describe('Programs page (FR-CRS-01–03)', () => {
  test('lists programs and filters them through the URL', async ({ page }) => {
    await page.goto('/courses');
    await expect(page.getByRole('heading', { level: 1, name: 'Our Programs' })).toBeVisible();
    const cards = page.getByRole('link', { name: /^View program: / });
    await expect(resultCount(page)).toHaveText('Showing 1–12 of 42 programs');
    await expect(cards).toHaveCount(12);
    await expect(page.getByText(/Registration fee: 5,000 RWF/)).toBeVisible();

    const tab = page.getByRole('button', { name: 'Software Development' });
    await tab.click();
    await expect(page).toHaveURL(/category=software-development/);
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(resultCount(page)).not.toHaveText(/of 42 programs/);

    await page.getByRole('searchbox', { name: 'Search programs' }).fill('frontend');
    await expect(page).toHaveURL(/q=frontend/);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('aria-label', 'View program: Frontend Development');
  });

  test('pages through all 42 programs, 12 at a time, keeping the filters', async ({ page }) => {
    await page.goto('/courses');
    const cards = page.getByRole('link', { name: /^View program: / });
    const pages = page.getByRole('navigation', { name: 'Program pages' });
    await expect(pages.getByText('Previous')).toHaveAttribute('aria-disabled', 'true');

    await pages.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/\/courses\?page=2#programs$/);
    await expect(resultCount(page)).toHaveText('Showing 13–24 of 42 programs');
    await expect(cards).toHaveCount(12);

    await page.goto('/courses?page=4');
    await expect(resultCount(page)).toHaveText('Showing 37–42 of 42 programs');
    await expect(cards).toHaveCount(6);
    await expect(pages.getByText('Next')).toHaveAttribute('aria-disabled', 'true');

    // A page past the end shows the last page; choosing a category goes back to page 1.
    await page.goto('/courses?page=99');
    await expect(resultCount(page)).toHaveText('Showing 37–42 of 42 programs');
    await page.getByRole('button', { name: 'AI & Data' }).click();
    await expect(page).not.toHaveURL(/page=/);
  });

  test('lists programs in guide order with the internship in its own tab', async ({ page }) => {
    await page.goto('/courses');
    const cards = page.getByRole('link', { name: /^View program: / });
    await expect(cards.first()).toHaveAttribute('aria-label', 'View program: Software Engineering');
    await page.goto('/courses?page=4');
    await expect(cards.last()).toHaveAttribute(
      'aria-label',
      'View program: Academic Internship & Mentorship Program',
    );

    await page.getByRole('button', { name: 'Academic Internship' }).click();
    await expect(page).not.toHaveURL(/page=/);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('href', '/internship');
    await expect(page.getByText('25,000 RWF')).toBeVisible();

    await page.getByRole('button', { name: 'Languages & Exam Preparation' }).click();
    await expect(cards).toHaveCount(4);
    await expect(page.getByText('Candida Libre Preparation')).toBeVisible();
  });

  test('finds programs by skill, tool or exam', async ({ page }) => {
    await page.goto('/courses?q=ielts');
    const cards = page.getByRole('link', { name: /^View program: / });
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute(
      'aria-label',
      'View program: English Exam Preparation',
    );

    await page.goto('/courses?q=business%20excel');
    await expect(cards.first()).toHaveAttribute(
      'aria-label',
      'View program: Microsoft Excel for Business',
    );
  });

  test('shows an empty state with a way to clear the filters', async ({ page }) => {
    await page.goto('/courses?q=no-such-program-xyz');
    await expect(page.getByText('No programs match your search')).toBeVisible();
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/courses$/, { timeout: 15_000 });
    await expect(page.getByRole('searchbox', { name: 'Search programs' })).toHaveValue('');
    await expect(page.getByRole('link', { name: /^View program: / }).first()).toBeVisible();
  });

  test('opens a program from its card', async ({ page }) => {
    await page.goto('/courses');
    await page
      .getByRole('link', { name: /^View program: / })
      .first()
      .click();
    await expect(page).toHaveURL(/\/courses\/[a-z0-9-]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
