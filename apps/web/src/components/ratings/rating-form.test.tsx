import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RatingDirection } from '@up-skills-hub/shared';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en/ratings.json';
import { RatingForm } from './rating-form';

const renderForm = (props: Partial<Parameters<typeof RatingForm>[0]> = {}) => {
  const action = vi.fn().mockResolvedValue({ ok: true });
  const onDone = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <RatingForm
        direction={RatingDirection.EMPLOYER_TO_TRAINEE}
        rateeName="Eric"
        initial={null}
        action={action}
        onDone={onDone}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { action, onDone };
};

describe('RatingForm (FR-HIR-05)', () => {
  it('asks for stars before submitting', async () => {
    const { action } = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Submit rating' }));
    expect(await screen.findByText('Choose a star rating.')).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('names the star choice in words and sends stars, tags and comment', async () => {
    const { action, onDone } = renderForm();
    fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(screen.getByText('Very good')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Paid on time' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'On time' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Comment/ }), {
      target: { value: 'Clean work.' },
    });
    expect(screen.getByText('11 / 500')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit rating' }));
    await waitFor(() =>
      expect(action).toHaveBeenCalledWith(
        { stars: 4, tags: ['ON_TIME'], comment: 'Clean work.' },
        false,
      ),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
  });

  it('edits an existing rating and shows API errors', async () => {
    const action = vi.fn().mockResolvedValue({
      ok: false,
      message: 'Ratings can only be changed in the first 48 hours.',
    });
    renderForm({
      direction: RatingDirection.TRAINEE_TO_EMPLOYER,
      action,
      initial: {
        id: '3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d',
        direction: RatingDirection.TRAINEE_TO_EMPLOYER,
        stars: 5,
        comment: null,
        tags: ['PAID_ON_TIME'],
        createdAt: '2026-12-01T10:00:00.000Z',
        editableUntil: '2026-12-03T10:00:00.000Z',
        editable: true,
      },
    });
    expect(screen.getByRole('radio', { name: '5 stars' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Paid on time' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText('Ratings can only be changed in the first 48 hours.'),
    ).toBeInTheDocument();
    expect(action).toHaveBeenCalledWith(expect.objectContaining({ stars: 5 }), true);
  });
});
