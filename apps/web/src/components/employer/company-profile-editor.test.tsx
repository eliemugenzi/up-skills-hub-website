import { type CompanyProfile, EmployerType } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import companyMessages from '../../../messages/en/company-profile.json';
import traineeMessages from '../../../messages/en/trainee-profile.json';
import { ToastProvider } from '@/components/ui/toast';
import { chooseOption } from '@/components/ui/select-test-utils';
import { CompanyProfileEditor, initials, nationalPhone } from './company-profile-editor';

const actions = vi.hoisted(() => ({
  saveCompanyAction: vi.fn(),
  setLogoAction: vi.fn(),
  removeLogoAction: vi.fn(),
}));
vi.mock('@/app/employer/company/actions', () => actions);

const profile = (overrides: Partial<CompanyProfile> = {}): CompanyProfile => ({
  type: EmployerType.COMPANY,
  name: 'Imena Ltd',
  logoUrl: null,
  industry: null,
  district: null,
  description: 'Imena builds retail software for growing businesses.',
  website: null,
  tin: null,
  contactPerson: 'Test Contact',
  phone: '+250788412905',
  email: 'boss@example.com',
  ...overrides,
});

const renderEditor = (value = profile()) =>
  render(
    <NextIntlClientProvider
      locale="en"
      messages={{ ...companyMessages, ...traineeMessages }}
      timeZone="Africa/Kigali"
    >
      <ToastProvider closeLabel="Close">
        <CompanyProfileEditor profile={value} />
      </ToastProvider>
    </NextIntlClientProvider>,
  );

beforeEach(() => vi.clearAllMocks());

describe('helpers', () => {
  it('shows stored phones as the digits after +250', () => {
    expect(nationalPhone('+250788412905')).toBe('788 412 905');
    expect(nationalPhone('0788412905')).toBe('788 412 905');
    expect(nationalPhone(null)).toBe('');
  });

  it('takes initials from the first two words', () => {
    expect(initials('Imena Ltd')).toBe('IL');
    expect(initials('Kigali')).toBe('KI');
  });
});

describe('CompanyProfileEditor (E7)', () => {
  it('shows the read-only account type and sign-in email, with no save bar until a change', () => {
    renderEditor();
    expect(screen.getByText('Company')).toBeTruthy();
    expect(screen.getByLabelText('Work email')).toHaveProperty('readOnly', true);
    expect(screen.getByLabelText('Contact phone')).toHaveProperty('value', '788 412 905');
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.getByText('2 of 3 complete')).toBeTruthy();
  });

  it('updates the preview as the employer types and picks an industry', () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText('Company or display name'), {
      target: { value: 'Imena Software' },
    });
    expect(screen.getByTestId('preview-name').textContent).toBe('Imena Software');
    chooseOption(screen.getByLabelText('Industry'), 'Information Technology & Software');
    expect(screen.getAllByText('Information Technology & Software').length).toBeGreaterThan(1);
  });

  it('checks the form before saving and does not call the API when it is invalid', () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText(/^TIN/), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText(/^Short description/), { target: { value: 'Short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('A TIN has 9 digits.')).toBeTruthy();
    expect(screen.getByText(/at least 20 characters/)).toBeTruthy();
    expect(actions.saveCompanyAction).not.toHaveBeenCalled();
  });

  it('saves, then shows the saved values and a toast', async () => {
    actions.saveCompanyAction.mockResolvedValue({
      ok: true,
      data: { profile: profile({ website: 'https://imena.rw' }) },
    });
    renderEditor();
    fireEvent.change(screen.getByLabelText(/^Website/), { target: { value: 'https://imena.rw' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(actions.saveCompanyAction).toHaveBeenCalledWith(
        expect.objectContaining({ website: 'https://imena.rw', phone: '788 412 905' }),
      ),
    );
    expect(await screen.findByText('Company profile saved.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  it('shows API field errors', async () => {
    actions.saveCompanyAction.mockResolvedValue({
      ok: false,
      message: 'Check the highlighted fields.',
      fieldErrors: { website: 'Enter a full web address.' },
    });
    renderEditor();
    fireEvent.change(screen.getByLabelText(/^Website/), { target: { value: 'https://imena.rw' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter a full web address.')).toBeTruthy();
    expect(screen.getByText('Check the highlighted fields.')).toBeTruthy();
  });

  it('refuses logos that are not PNG, JPG or WebP, or larger than 2 MB', () => {
    renderEditor();
    const input = screen.getByLabelText('Company logo');
    fireEvent.change(input, {
      target: { files: [new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })] },
    });
    expect(screen.getByRole('alert').textContent).toBe('Choose a PNG, JPG or WebP image.');
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'logo.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [big] } });
    expect(screen.getByRole('alert').textContent).toBe('The logo is larger than 2 MB.');
    expect(actions.setLogoAction).not.toHaveBeenCalled();
  });

  it('uploads a valid logo straight away', async () => {
    actions.setLogoAction.mockResolvedValue({ ok: true, data: { profile: profile() } });
    renderEditor();
    fireEvent.change(screen.getByLabelText('Company logo'), {
      target: { files: [new File(['png'], 'logo.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(actions.setLogoAction).toHaveBeenCalledOnce());
    expect(await screen.findByText('Logo saved.')).toBeTruthy();
  });
});
