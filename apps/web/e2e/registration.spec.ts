import { expect, type Page, test } from '@playwright/test';
import { latestEmail } from './mailpit';

/*
 * P4 registration against the real API: registrations are saved in the
 * development database (each run adds some, with e2e-…@example.com
 * addresses) and the confirmation email is read from Mailpit.
 */

/** Picks onsite or online for one chosen program or language course. */
async function chooseMode(page: Page, course: string, mode: 'Onsite' | 'Online') {
  await page
    .getByRole('radiogroup', { name: `How you will follow ${course}` })
    .getByRole('radio', { name: mode })
    .click();
}

const uniqueEmail = (who: string) =>
  `e2e-${who}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;

test.describe('P4 registration', () => {
  test('walks through the four steps, with a mode per program, and is saved', async ({ page }) => {
    const email = uniqueEmail('trainee');
    const since = Date.now();
    await page.goto('/register?program=frontend-development');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove Frontend Development' })).toBeVisible();

    // Step 1: each program, and the language course, needs onsite or online.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Choose onsite or online.')).toBeVisible();
    await chooseMode(page, 'Frontend Development', 'Onsite');
    await page.getByRole('checkbox', { name: 'AI for Business' }).check();
    await chooseMode(page, 'AI for Business', 'Online');
    await page.getByLabel('Language or exam preparation').click();
    await page.getByRole('option', { name: 'French A1', exact: true }).click();
    await chooseMode(page, 'French A1', 'Online');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 2: about you, with a phone check.
    await expect(page.getByRole('heading', { level: 2, name: 'About you' })).toBeFocused();
    await page.getByLabel('Full name').fill('Test Applicant');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Phone number').fill('7812');
    await page.getByLabel('Female').check();
    await page.getByLabel('Home address').fill('Remera, Gasabo, Kigali');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText(/Enter a Rwandan mobile number/)).toBeVisible();
    await page.getByLabel('Phone number').fill('788 123 456');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 3: education.
    await expect(page.getByRole('heading', { level: 2, name: 'Education' })).toBeVisible();
    await page.getByLabel(/Current school/).fill('University of Rwanda');
    await page.getByLabel(/Department or field/).fill('Computer Science');
    await page.getByRole('radio', { name: 'University' }).check();
    await page.getByLabel('I have a personal laptop').check();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 4: payment and confirm.
    await expect(page.getByRole('heading', { level: 2, name: 'Payment & confirm' })).toBeVisible();
    await expect(page.getByText(/Mobile Money: 1329338/)).toBeVisible();
    await page.getByLabel('WhatsApp').check();
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await expect(page.getByText('Please confirm to submit your registration.')).toBeVisible();
    await page.getByLabel(/I confirm the information is correct/).check();
    await page.getByLabel(/I agree that Up Skills Hub may process my data/).check();
    await page.getByRole('button', { name: 'Submit registration' }).click();

    const heading = page.getByRole('heading', {
      level: 1,
      name: 'Thank you for registering at Up Skills Hub!',
    });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page.getByRole('link', { name: 'Explore more programs' })).toHaveAttribute(
      'href',
      '/courses',
    );

    // The API saved it and confirmed each choice with its mode and fee.
    const confirmation = await latestEmail(page, email, since);
    expect(confirmation).toContain('Frontend Development · Onsite · 70,000 RWF per month');
    expect(confirmation).toContain('AI for Business · Online · 80,000 RWF per month');
    expect(confirmation).toContain('French A1 · Online · 60,000 RWF per month');
  });

  test('an exam preparation is registered as paid once', async ({ page }) => {
    const email = uniqueEmail('exam');
    const since = Date.now();
    await page.goto('/register?program=english-exam-preparation');
    await chooseMode(page, 'English Exam Preparation', 'Onsite');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('Full name').fill('Test Exam Candidate');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Phone number').fill('788 123 456');
    await page.getByLabel('Female').check();
    await page.getByLabel('Home address').fill('Kicukiro, Kigali');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel(/Current school/).fill('Lycée de Kigali');
    await page.getByLabel(/Department or field/).fill('Languages');
    await page.getByRole('radio', { name: 'Secondary' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel(/I confirm the information is correct/).check();
    await page.getByLabel(/I agree that Up Skills Hub may process my data/).check();
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Thank you for registering at Up Skills Hub!' }),
    ).toBeVisible();
    expect(await latestEmail(page, email, since)).toContain(
      'English Exam Preparation · Onsite · 70,000 RWF paid once',
    );
  });

  test('an exam program from the URL is pre-selected in the dropdown', async ({ page }) => {
    await page.goto('/register?program=french-exam-preparation');
    await expect(page.getByLabel('Language or exam preparation')).toHaveText(
      'French Exam Preparation',
    );
  });

  test('offers programs 1–37, and each language level and exam program on its own', async ({
    page,
  }) => {
    await page.goto('/register?program=frontend-development');
    const picker = page.getByRole('group', { name: 'Select program(s)' });
    await expect(picker.getByRole('checkbox')).toHaveCount(37);
    await expect(
      picker.getByRole('checkbox', { name: 'CPA Examination Preparation' }),
    ).toBeAttached();
    await page.getByLabel('Language or exam preparation').click();
    const languages = page.getByRole('listbox').getByRole('option');
    await expect(languages).toHaveText([
      'None selected',
      'English A1',
      'English A2',
      'French A1',
      'French A2',
      'English B1',
      'English B2',
      'French B1',
      'French B2',
      'English Exam Preparation',
      'French Exam Preparation',
    ]);
  });

  test('"Apply for Internship" opens the same form with the internship ticked', async ({
    page,
  }) => {
    await page.goto('/internship');
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Apply for Internship' })
      .first()
      .click();
    await expect(page).toHaveURL(/\/register\?track=internship$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Academic Internship' })).toBeChecked();
    // SRD 5.1: interns choose their area, which goes into their Intern ID.
    const area = page.getByRole('combobox', { name: /Internship area/ });
    await expect(area).toBeVisible();
    await area.click();
    await expect(page.getByRole('option', { name: 'ICT & Technology' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Business & Management' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Other Fields' })).toBeVisible();
  });

  test('old registration links redirect to the shared form', async ({ page }) => {
    await page.goto('/courses/frontend-development/apply');
    await expect(page).toHaveURL(/\/register\?program=frontend-development$/);
    await expect(page.getByRole('button', { name: 'Remove Frontend Development' })).toBeVisible();

    await page.goto('/internship/apply');
    await expect(page).toHaveURL(/\/register\?track=internship$/);

    await page.goto('/courses/academic-internship/apply');
    await expect(page.getByRole('checkbox', { name: 'Academic Internship' })).toBeChecked();
  });

  test('an unknown program in the link still opens the form, with nothing chosen', async ({
    page,
  }) => {
    await page.goto('/register?program=not-a-course');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(0);
  });

  test('an intern from Kenya registers with a Kenyan number and a recommendation letter', async ({
    page,
  }) => {
    // The internship has no onsite/online choice.
    await page.goto('/register?track=internship');
    // SRD 5.1: the area is needed before going on.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Choose your internship area.')).toBeVisible();
    await page.getByRole('combobox', { name: /Internship area/ }).click();
    await page.getByRole('option', { name: 'Business & Management' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { level: 2, name: 'About you' })).toBeFocused();
    await page.getByLabel('Full name').fill('Test Intern');
    await page.getByLabel('Email').fill(uniqueEmail('intern'));
    const country = page.getByRole('combobox', { name: 'Country' });
    await expect(country).toHaveValue('Rwanda');
    await page.getByLabel('Phone number').fill('0712 345 678');
    await page.getByLabel('Male', { exact: true }).check();
    await page.getByLabel('Home address').fill('Westlands, Nairobi');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Enter a Rwandan mobile number, e.g. 078 123 4567')).toBeVisible();

    await country.fill('ken');
    await page.getByRole('option', { name: 'Kenya' }).click();
    await expect(country).toHaveValue('Kenya');
    await expect(page.getByText('+254')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { level: 2, name: 'Education' })).toBeVisible();
    await page.getByLabel(/Current school/).fill('University of Nairobi');
    await page.getByLabel(/Department or field/).fill('Computer Science');
    await page.getByRole('radio', { name: 'University' }).check();
    await page.locator('#recommendationLetter').setInputFiles({
      name: 'Recommendation_Letter.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
    });
    await expect(page.getByText('Recommendation_Letter.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { level: 2, name: 'Payment & confirm' })).toBeVisible();
    await page.getByLabel(/I confirm the information is correct/).check();
    await page.getByLabel(/I agree that Up Skills Hub may process my data/).check();
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Thank you for registering at Up Skills Hub!' }),
    ).toBeVisible();
  });
});
