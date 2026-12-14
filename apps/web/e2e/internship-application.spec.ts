import { expect, test } from '@playwright/test';

// A tiny but real PDF: the server action checks the "%PDF-" signature.
const cvPdf = {
  name: 'Test_CV.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
  ),
};

test('P6 internship application: three steps, validation, CV upload and confirmation', async ({
  page,
}) => {
  await page.goto('/internship/apply');
  await expect(page.getByRole('heading', { level: 1, name: 'Apply for Internship' })).toBeVisible();

  // Step 1: personal details.
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await page.getByLabel('Full name').fill('Test Intern');
  await page.getByLabel('Phone number').fill('0781234567');
  await page.getByLabel('Email').fill('intern@example.com');
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 2: studies and track, with the end-before-start rule.
  await expect(page.getByRole('heading', { name: 'Your studies and track' })).toBeFocused();
  await page
    .getByRole('textbox', { name: 'Institution', exact: true })
    .fill('University of Rwanda');
  await page.getByLabel('Field of study').fill('Computer Science');
  await page.getByText('Academic', { exact: true }).click();
  await page.getByLabel('Preferred track').selectOption({ index: 1 });
  await page.getByLabel('Availability start date').fill('2027-04-12');
  await page.getByLabel('Availability end date').fill('2027-01-12');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('The end date must be after the start date.')).toBeVisible();
  await page.getByLabel('Availability end date').fill('2027-07-12');
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 3: documents. Going back keeps what was typed.
  await expect(page.getByRole('heading', { name: 'Upload your documents' })).toBeVisible();
  // Arriving on the last step must not submit the form or show its errors.
  await expect(page.getByText('Please agree so we can process your details.')).toBeHidden();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Field of study')).toHaveValue('Computer Science');
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByText('Upload your CV as a PDF.')).toBeVisible();
  await expect(page.getByText('Please agree so we can process your details.')).toBeVisible();

  await page.getByLabel('Curriculum Vitae (CV)').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(page.getByText('Upload a PDF file.')).toBeVisible();

  await page.getByLabel('Curriculum Vitae (CV)').setInputFiles(cvPdf);
  await expect(page.getByText(/Test_CV\.pdf ·/)).toBeVisible();
  await page.getByLabel(/I confirm that the information/).check();
  await page.getByRole('button', { name: 'Submit application' }).click();

  const heading = page.getByRole('heading', { level: 1, name: 'Application received!' });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByText(/intern@example\.com/)).toBeVisible();
});
