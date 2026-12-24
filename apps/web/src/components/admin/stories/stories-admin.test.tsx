import { type AdminStory } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import common from '../../../../messages/en/common.json';
import content from '../../../../messages/en/admin-content.json';
import site from '../../../../messages/en/admin-site.json';
import stories from '../../../../messages/en/admin-stories.json';
import { RowControls } from '@/components/admin/content/row-controls';
import { ToastProvider } from '@/components/ui/toast';
import { ProjectDrawer } from './project-drawer';
import { StoryDrawer } from './story-drawer';
import { chooseOption } from '@/components/ui/select-test-utils';

const actions = vi.hoisted(() => ({
  saveStoryAction: vi.fn(),
  storyVisibilityAction: vi.fn(),
  moveStoryAction: vi.fn(),
  deleteStoryAction: vi.fn(),
  saveProjectAction: vi.fn(),
  projectVisibilityAction: vi.fn(),
  moveProjectAction: vi.fn(),
  deleteProjectAction: vi.fn(),
  saveLeadershipAction: vi.fn(),
}));
vi.mock('@/app/admin/stories/actions', () => actions);
vi.mock('@/app/admin/services/actions', () => ({
  moveServiceAction: vi.fn(),
  serviceVisibilityAction: vi.fn(),
  movePartnerAction: vi.fn(),
  partnerVisibilityAction: vi.fn(),
}));
vi.mock('@/app/admin/content/actions', () => ({
  moveTeamMemberAction: vi.fn(),
  teamVisibilityAction: vi.fn(),
}));

const messages = { ...common, ...content, ...site, ...stories };
const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const PROGRAMS = ['Frontend Development', 'Academic Internship'];
const STORY: AdminStory = {
  id: '7f3e2b1a-0000-4000-8000-000000000001',
  type: 'TESTIMONIAL',
  name: 'Grace Uwimana',
  course: 'A course no longer offered',
  currentRole: null,
  quote: 'I built my first client site here.',
  photoUrl: null,
  cohort: null,
  tag: null,
  imageUrl: null,
  featured: false,
  visible: false,
  sortOrder: 1,
  consentAt: null,
  consentBy: null,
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
  vi.clearAllMocks();
  actions.saveStoryAction.mockResolvedValue({ ok: true });
  actions.saveProjectAction.mockResolvedValue({ ok: true });
});

const drawer = () => screen.getByRole('dialog');

describe('StoryDrawer (AD12)', () => {
  const fill = () => {
    fireEvent.change(within(drawer()).getByLabelText(/^Person/), {
      target: { value: 'Grace Uwimana' },
    });
    chooseOption(within(drawer()).getByLabelText(/^Program/), 'Frontend Development');
    fireEvent.change(within(drawer()).getByLabelText(/^Quote/), {
      target: { value: 'I built my first client site here.' },
    });
  };

  it('refuses to publish without consent, but saves as hidden', async () => {
    renderAdmin(<StoryDrawer type="TESTIMONIAL" programs={PROGRAMS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload testimonial' }));
    fill();

    fireEvent.click(within(drawer()).getByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(within(drawer()).getByLabelText(/person agreed/)).toHaveAttribute(
        'aria-invalid',
        'true',
      ),
    );
    expect(actions.saveStoryAction).not.toHaveBeenCalled();

    fireEvent.click(within(drawer()).getByRole('button', { name: 'Save as hidden' }));
    await waitFor(() => expect(actions.saveStoryAction).toHaveBeenCalledTimes(1));
    expect(actions.saveStoryAction.mock.calls[0]?.slice(0, 2)).toEqual([
      null,
      expect.objectContaining({
        type: 'TESTIMONIAL',
        program: 'Frontend Development',
        visible: false,
        consent: false,
      }),
    ]);
  });

  it('publishes once consent is ticked', async () => {
    renderAdmin(<StoryDrawer type="INTERNSHIP" programs={PROGRAMS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload testimonial' }));
    fill();
    fireEvent.click(within(drawer()).getByLabelText(/person agreed/));
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(actions.saveStoryAction.mock.calls[0]?.[1]).toMatchObject({
        type: 'INTERNSHIP',
        visible: true,
        consent: true,
      }),
    );
  });

  it('shows a typed program under Other when it is not in the list', () => {
    renderAdmin(<StoryDrawer story={STORY} type="TESTIMONIAL" programs={PROGRAMS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Grace Uwimana' }));
    expect(within(drawer()).getByRole('combobox', { name: /^Program\b/ })).toHaveTextContent(
      /other/i,
    );
    expect(within(drawer()).getByLabelText(/^Program name/)).toHaveValue(
      'A course no longer offered',
    );
  });
});

describe('ProjectDrawer (AD12)', () => {
  it('sends comma-separated technologies and trainees as lists', async () => {
    renderAdmin(<ProjectDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    const field = (label: RegExp, value: string) =>
      fireEvent.change(within(drawer()).getByLabelText(label), { target: { value } });
    field(/^Project title/, 'Farmers market app');
    field(/^Description/, 'Orders for local farmers.');
    field(/^Technologies/, 'React, , Node.js');
    field(/^Trainee names/, 'Grace Uwimana, Eric M');
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Save & publish' }));
    await waitFor(() => expect(actions.saveProjectAction).toHaveBeenCalledTimes(1));
    expect(actions.saveProjectAction.mock.calls[0]?.[1]).toMatchObject({
      technologies: ['React', '', 'Node.js'],
      trainees: ['Grace Uwimana', 'Eric M'],
    });
  });

  it('needs at least one trainee', async () => {
    renderAdmin(<ProjectDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Save & publish' }));
    await waitFor(() =>
      expect(within(drawer()).getByLabelText(/^Trainee names/)).toHaveAttribute(
        'aria-invalid',
        'true',
      ),
    );
    expect(actions.saveProjectAction).not.toHaveBeenCalled();
  });
});

describe('RowControls for stories (AD12)', () => {
  const target = { kind: 'story' as const, key: STORY.id, name: 'Grace', visible: false };

  it('offers no Show without consent, and no arrows while filtered', () => {
    renderAdmin(
      <RowControls target={target} position={1} count={2} canMove={false} canShow={false} />,
    );
    expect(screen.queryByRole('button', { name: /Show Grace/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Move Grace/ })).toBeNull();
  });
});
