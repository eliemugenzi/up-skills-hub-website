import { expect, type Page, test } from '@playwright/test';
import { ADMIN_STATE } from './admin-session';
import { signInAsNewTrainee } from './trainee-session';

/*
 * M1 Browse Talent and M2 the public profile, on the test database: an
 * admin creates a trainee, who makes their profile public through the API;
 * a visitor then finds them with the filters, opens the profile and is sent
 * to Employer Login by Hire Now. Admin sign-in codes are per account, so
 * this runs once, on desktop, and checks 360px by resizing.
 */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c40000000049454e44ae426082',
  'hex',
);

test.describe.configure({ mode: 'serial' });
test.use({ storageState: ADMIN_STATE });
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Runs once, on desktop.');
});

/** Letters only, so the name and its slug are unique to this run. */
const tag = Array.from({ length: 6 }, () =>
  String.fromCharCode(97 + Math.floor(Math.random() * 26)),
).join('');
const NAME = `Talent ${tag[0]!.toUpperCase()}${tag.slice(1)}`;
const EMAIL = `talent-${tag}@example.com`;

async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  if (!folder) return;
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function fitsPhone(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test('a visitor finds a public trainee, opens their profile and is asked to sign in to hire', async ({
  page,
}) => {
  // An admin creates the trainee; they make their profile public (FR-TAL-03).
  await signInAsNewTrainee(page, { fullName: NAME, email: EMAIL });
  const { skills } = (await (await page.request.get('/api/skills')).json()) as {
    skills: { id: string; name: string }[];
  };
  const react = skills.find((skill) => skill.name === 'React')!;
  const figma = skills.find((skill) => skill.name === 'Figma')!;
  expect(
    (
      await page.request.put('/api/trainee/profile/photo', {
        multipart: { photo: { name: 'me.png', mimeType: 'image/png', buffer: PNG } },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await page.request.put('/api/trainee/profile/skills', {
        data: {
          skills: [
            { skillId: react.id, level: 'ADVANCED' },
            { skillId: figma.id, level: 'INTERMEDIATE' },
          ],
        },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await page.request.post('/api/trainee/profile/projects', {
        multipart: {
          data: JSON.stringify({
            title: 'Kigali Farmers Market',
            description: 'Produce storefront with MoMo checkout.',
            link: 'https://example.com/market',
            technologyIds: [react.id],
            keepImages: [],
          }),
          images: { name: 'shot.png', mimeType: 'image/png', buffer: PNG },
        },
      })
    ).status(),
  ).toBe(201);
  const saved = await page.request.put('/api/trainee/profile', {
    data: {
      headline: 'React developer',
      bio: 'I build storefronts and dashboards for Kigali businesses.',
      district: 'NYARUGENGE',
      showPublicly: true,
    },
  });
  expect(saved.status()).toBe(200);
  const { profile } = (await saved.json()) as { profile: { slug: string; isPublic: boolean } };
  expect(profile.isPublic).toBe(true);

  // M1 as a visitor: the marketplace tabs, then the filters in the URL.
  await page.context().clearCookies();
  await page.goto('/talent');
  await expect(page.getByRole('heading', { level: 1, name: 'Talent Marketplace' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Browse Talent' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByLabel('Search').fill(tag);
  await expect(page).toHaveURL(new RegExp(`q=${tag}`));
  await expect(page.getByRole('heading', { name: '1 trainee or intern' })).toBeVisible();
  const card = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: NAME }) });
  await expect(card.getByText('React developer')).toBeVisible();
  await expect(card.getByText('Frontend Development trainee · 0 tasks completed')).toBeVisible();
  await expect(card.getByText('New talent')).toBeVisible();
  await expect(page.getByText(EMAIL)).toBeHidden();

  await page.getByLabel('React').check();
  await expect(page).toHaveURL(new RegExp(`skill=${react.id}`));
  await expect(card).toBeVisible();
  await page.getByRole('combobox', { name: 'Program category' }).click();
  await page.getByRole('option', { name: 'Cybersecurity' }).click();
  await expect(page).toHaveURL(/category=cybersecurity/);
  await expect(page.getByText('No trainees match these filters')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Clear filters' }).last().click();
  await expect(page).toHaveURL(/\/talent$/);
  await page.getByLabel('Search').fill(tag);
  await expect(page).toHaveURL(new RegExp(`q=${tag}`));
  await expect(page.getByRole('heading', { name: '1 trainee or intern' })).toBeVisible();
  await shot(page, 'm1-browse');
  await fitsPhone(page);

  // M2: the public profile, never with phone, email or member ID.
  await card.getByRole('link', { name: `View ${NAME}'s profile` }).click();
  await expect(page).toHaveURL(`/talent/${profile.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByText('React developer')).toBeVisible();
  await expect(page.getByText('Nyarugenge')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Skills' }).getByRole('listitem').filter({ hasText: 'React' }),
  ).toContainText('Advanced');
  await expect(page.getByRole('heading', { name: 'Kigali Farmers Market' })).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Screenshot of Kigali Farmers Market' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Live site of Kigali Farmers Market/ }),
  ).toHaveAttribute('href', 'https://example.com/market');
  await expect(page.getByText(EMAIL)).toBeHidden();
  await expect(
    page.getByText(/USH-\d{4}-(TRA|INT)-[A-Z]{2,4}-\d{4,6}|USH-\d{4}-\d{4}/),
  ).toBeHidden();
  await shot(page, 'm2-profile');
  await fitsPhone(page);

  // Hire Now signs the visitor in as an employer and comes back here.
  await page.getByRole('link', { name: 'Hire Now' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/login\\?as=employer&next=%2Ftalent%2F${profile.slug}`));

  // A profile that doesn't exist (or isn't public) shows Not found. The list's
  // loading screen streams the page, so Next marks it noindex instead of a 404.
  await page.goto('/talent/nobody-here-at-all');
  await expect(
    page.getByRole('heading', { level: 1, name: 'This page took a different path' }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});

// Employers get an invite dialog (my-jobs.spec.ts); admins and trainees never see Hire Now.
test('an admin does not see Hire Now', async ({ page }) => {
  const { talent } = (await (await page.request.get(`/api/talent?q=${tag}`)).json()) as {
    talent: { slug: string }[];
  };
  await page.goto(`/talent/${talent[0]!.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Hire Now' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hire Now' })).toHaveCount(0);
});
