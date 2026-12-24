import { type AdminPartner, type AdminService } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-content.json';
import { ToastProvider } from '@/components/ui/toast';
import { imageProblem } from './image-field';
import { PartnerDrawer } from './partner-drawer';
import { RowControls } from './row-controls';
import { ServiceDrawer } from './service-drawer';

const actions = vi.hoisted(() => ({
  updateServiceAction: vi.fn(),
  serviceVisibilityAction: vi.fn(),
  moveServiceAction: vi.fn(),
  serviceImageAction: vi.fn(),
  savePartnerAction: vi.fn(),
  partnerVisibilityAction: vi.fn(),
  movePartnerAction: vi.fn(),
  deletePartnerAction: vi.fn(),
}));
vi.mock('@/app/admin/services/actions', () => actions);
vi.mock('@/app/admin/content/actions', () => ({
  moveTeamMemberAction: vi.fn(),
  teamVisibilityAction: vi.fn(),
}));
vi.mock('@/app/admin/stories/actions', () => ({
  moveStoryAction: vi.fn(),
  storyVisibilityAction: vi.fn(),
  moveProjectAction: vi.fn(),
  projectVisibilityAction: vi.fn(),
}));

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const SERVICE: AdminService = {
  slug: 'it-support',
  name: 'IT Support',
  icon: 'wrench',
  summary: 'Onsite help.',
  description: 'We keep offices running.',
  benefits: ['Wi-Fi setup', 'Backups'],
  imageUrl: null,
  sortOrder: 4,
  visible: true,
  requestsThisMonth: 2,
};
const PARTNER: AdminPartner = {
  id: '7f3e2b1a-0000-4000-8000-000000000001',
  name: 'Imena',
  logoUrl: '/partners/imena.png',
  websiteUrl: 'https://imena.rw',
  visible: true,
  sortOrder: 1,
};

beforeAll(() => {
  // jsdom has no <dialog> methods; the drawers open with showModal().
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});
beforeEach(() => vi.clearAllMocks());

describe('imageProblem (AD13)', () => {
  it('accepts PNG, JPG and WebP up to 2 MB only', () => {
    const file = (type: string, size = 10) => new File([new Uint8Array(size)], 'x', { type });
    expect(imageProblem(file('image/png'))).toBeNull();
    expect(imageProblem(file('image/jpeg'))).toBeNull();
    expect(imageProblem(file('image/webp'))).toBeNull();
    expect(imageProblem(file('image/svg+xml'))).toBe('type');
    expect(imageProblem(file('image/png', 2 * 1024 * 1024 + 1))).toBe('size');
  });
});

describe('RowControls (AD13)', () => {
  const target = { kind: 'service' as const, key: 'it-support', name: 'IT Support', visible: true };

  it('disables moving past either end and says whether it is visible', () => {
    renderAdmin(<RowControls target={target} position={1} count={6} />);
    expect(screen.getByRole('button', { name: 'Move IT Support up' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Move IT Support down' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByText('Visible')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Position 1 of 6' })).toBeTruthy();
  });

  it('moves and hides through the actions', async () => {
    actions.moveServiceAction.mockResolvedValue({ ok: true, data: {} });
    actions.serviceVisibilityAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<RowControls target={target} position={3} count={6} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move IT Support up' }));
    await waitFor(() => expect(actions.moveServiceAction).toHaveBeenCalledWith('it-support', 'UP'));
    // The controls are disabled while the move is pending; wait until they are back.
    const hide = screen.getByRole('button', { name: 'Hide IT Support from the website' });
    await waitFor(() => expect(hide.hasAttribute('disabled')).toBe(false));
    fireEvent.click(hide);
    expect(await screen.findByText('IT Support is hidden from the website.')).toBeTruthy();
    expect(actions.serviceVisibilityAction).toHaveBeenCalledWith('it-support', false);
  });

  it('uses the partner actions for a partner, and reports failures', async () => {
    actions.partnerVisibilityAction.mockResolvedValue({ ok: false, message: 'Try again.' });
    renderAdmin(
      <RowControls
        target={{ kind: 'partner', key: PARTNER.id, name: 'Imena', visible: false }}
        position={2}
        count={2}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show Imena on the website' }));
    expect(await screen.findByText('Try again.')).toBeTruthy();
    expect(actions.partnerVisibilityAction).toHaveBeenCalledWith(PARTNER.id, true);
  });
});

describe('ServiceDrawer (AD13)', () => {
  it('sends the edited text; the shared schema drops empty benefits on save', async () => {
    actions.updateServiceAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<ServiceDrawer service={SERVICE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit IT Support' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Benefit 2' }), {
      target: { value: '' },
    });
    expect(screen.getByRole('radio', { name: 'wrench' })).toHaveProperty('checked', true);
    fireEvent.click(screen.getByRole('radio', { name: 'globe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a benefit' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Benefit 3' }), {
      target: { value: 'Printers' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save service' }));
    await waitFor(() =>
      expect(actions.updateServiceAction).toHaveBeenCalledWith(
        'it-support',
        expect.objectContaining({
          name: 'IT Support',
          icon: 'globe',
          benefits: ['Wi-Fi setup', '', 'Printers'],
        }),
      ),
    );
    expect(await screen.findByText('IT Support saved.')).toBeTruthy();
    expect(actions.serviceImageAction).not.toHaveBeenCalled();
  });

  it('checks required fields before saving', async () => {
    renderAdmin(<ServiceDrawer service={SERVICE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit IT Support' }));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save service' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Name/).getAttribute('aria-invalid')).toBe('true'),
    );
    expect(actions.updateServiceAction).not.toHaveBeenCalled();
  });
});

describe('PartnerDrawer (AD13)', () => {
  it('needs a logo to add a partner', async () => {
    renderAdmin(<PartnerDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'Add partner' }));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Imena' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save partner' }));
    expect(await screen.findByText('Choose the partner’s logo.')).toBeTruthy();
    expect(actions.savePartnerAction).not.toHaveBeenCalled();
  });

  it('edits a partner without a new logo', async () => {
    actions.savePartnerAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<PartnerDrawer partner={PARTNER} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Imena' }));
    expect(screen.getByLabelText(/^Website/)).toHaveProperty('value', 'https://imena.rw');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Imena Ltd' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save partner' }));
    await waitFor(() =>
      expect(actions.savePartnerAction).toHaveBeenCalledWith(
        PARTNER.id,
        { name: 'Imena Ltd', websiteUrl: 'https://imena.rw', visible: true },
        expect.any(FormData),
      ),
    );
    expect(await screen.findByText('Imena Ltd saved.')).toBeTruthy();
  });
});
