import { type AdminSiteContent } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import adminContent from '../../../../messages/en/admin-content.json';
import adminSite from '../../../../messages/en/admin-site.json';
import { ToastProvider } from '@/components/ui/toast';
import { ApproachForm } from './about-forms';
import { HeroForm, StatsForm } from './home-forms';
import { TeamDrawer } from './team-drawer';

const actions = vi.hoisted(() => ({
  publishSectionAction: vi.fn(),
  sectionImageAction: vi.fn(),
  saveTeamMemberAction: vi.fn(),
  teamVisibilityAction: vi.fn(),
  moveTeamMemberAction: vi.fn(),
  deleteTeamMemberAction: vi.fn(),
}));
vi.mock('@/app/admin/content/actions', () => actions);

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider
      locale="en"
      messages={{ ...adminContent, ...adminSite }}
      timeZone="Africa/Kigali"
    >
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const stat = (value: string, label: string) => ({ icon: 'users' as const, value, label });
const CONTENT: AdminSiteContent['content'] = {
  hero: {
    overline: 'IT, Business & AI',
    headline: 'Skills for Real Job Opportunities',
    highlight: 'Real Job Opportunities',
    subtext: 'Hands-on programs.',
    imageUrl: null,
    imageAlt: 'Trainees at a laptop',
  },
  intro: { heading: 'What we do', pillars: [] },
  achievements: [
    stat('610+', 'Trainees'),
    stat('110+', 'Projects'),
    stat('13+', 'Partners'),
    stat('41', 'Programs'),
  ],
  about: {
    intro: ['We train.'],
    imageUrl: null,
    imageAlt: 'A classroom',
    mission: 'Mission.',
    vision: 'Vision.',
    approach: [
      { title: 'Learn', text: 'Learn it.' },
      { title: 'Build', text: 'Build it.' },
      { title: 'Grow', text: 'Grow.' },
    ],
  },
  contact: {
    phone: '+250 781 796 283',
    email: 'hello@example.rw',
    address: 'KG 173 St',
    openingHours: 'Mon – Fri',
    mapQuery: 'Kigali',
    whatsapp: null,
  },
  social: [],
};
const never = { at: null, by: null };
const PUBLISHED: AdminSiteContent['published'] = {
  HERO: { at: '2026-12-21T09:00:00.000Z', by: 'Diane' },
  STATS: never,
  INTRO: never,
  ABOUT: never,
  APPROACH: never,
  CONTACT: never,
  SOCIAL: never,
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});

beforeEach(() => {
  Object.values(actions).forEach((action) => action.mockReset());
  actions.publishSectionAction.mockResolvedValue({ ok: true, data: {} });
});

describe('AD9 section editor', () => {
  it('shows who published last and enables Publish and Discard only after an edit', () => {
    renderAdmin(<HeroForm content={CONTENT} published={PUBLISHED} />);
    expect(screen.getByText('Last published 21 Dec 2026 by Diane')).toBeInTheDocument();
    const publish = screen.getByRole('button', { name: 'Publish changes' });
    expect(publish).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Sub-text/), { target: { value: 'New text.' } });
    expect(publish).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByLabelText(/^Sub-text/)).toHaveValue('Hands-on programs.');
  });

  it('refuses highlighted words missing from the headline without calling the API', async () => {
    renderAdmin(<HeroForm content={CONTENT} published={PUBLISHED} />);
    fireEvent.change(screen.getByLabelText(/^Highlighted words/), { target: { value: 'jobs!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Highlighted words/)).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(actions.publishSectionAction).not.toHaveBeenCalled();
  });

  it('puts an error on the right counter field', async () => {
    renderAdmin(<StatsForm content={CONTENT} published={PUBLISHED} />);
    const third = screen.getByRole('group', { name: 'Counter 3' });
    const value = third.querySelector('input[name="achievements.2.value"]') as HTMLInputElement;
    fireEvent.change(value, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    await waitFor(() => expect(value).toHaveAttribute('aria-invalid', 'true'));
  });

  it('publishes reordered steps in their new order', async () => {
    renderAdmin(<ApproachForm content={CONTENT} published={PUBLISHED} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move Step 3 up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish changes' }));
    await waitFor(() => expect(actions.publishSectionAction).toHaveBeenCalled());
    expect(actions.publishSectionAction.mock.calls[0]![0]).toEqual({
      section: 'APPROACH',
      value: {
        approach: [
          { title: 'Learn', text: 'Learn it.' },
          { title: 'Grow', text: 'Grow.' },
          { title: 'Build', text: 'Build it.' },
        ],
      },
    });
    // The minimum is three steps, so none can be removed.
    expect(screen.queryByRole('button', { name: /^Remove Step/ })).toBeNull();
  });
});

describe('AD9 team drawer', () => {
  it('checks the LinkedIn address before saving', async () => {
    renderAdmin(<TeamDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Grace' } });
    fireEvent.change(screen.getByLabelText(/^Role/), { target: { value: 'Mentor' } });
    fireEvent.change(screen.getByLabelText(/^LinkedIn/), { target: { value: 'evil.example/x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save member' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^LinkedIn/)).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(actions.saveTeamMemberAction).not.toHaveBeenCalled();
  });
});
