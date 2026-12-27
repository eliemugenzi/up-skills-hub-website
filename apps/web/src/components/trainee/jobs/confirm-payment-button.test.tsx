import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/trainee-jobs.json';
import { ConfirmPaymentButton } from './confirm-payment-button';

vi.mock('@/app/trainee/jobs/actions', () => ({ confirmPaymentAction: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => vi.fn() }));

describe('ConfirmPaymentButton (FR-HIR-04)', () => {
  it('offers to confirm the recorded payment', () => {
    render(
      <NextIntlClientProvider
        locale="en"
        messages={{ ...messages, Common: { close: 'Close' } }}
        timeZone="Africa/Kigali"
      >
        <ConfirmPaymentButton
          taskId="3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d"
          employerName="Imena Ltd"
          amount="290,000 RWF"
          method="MTN MoMo"
          date="20 Dec 2026"
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole('button', { name: 'Confirm payment received' })).toBeInTheDocument();
  });
});
