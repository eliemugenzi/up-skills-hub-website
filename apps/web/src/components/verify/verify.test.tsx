import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import common from '../../../messages/en/common.json';
import verify from '../../../messages/en/verify.json';
import { QrScanner } from './qr-scanner';
import { VerifyForm } from './verify-form';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
// The form loads the scanner lazily; tests render it directly.
vi.mock('next/dynamic', () => ({ default: () => () => null }));

const renderWithMessages = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ ...common, ...verify }}>
      {ui}
    </NextIntlClientProvider>,
  );

beforeEach(() => push.mockReset());

describe('VerifyForm (S7, FR-CRT-38, FR-CRT-42)', () => {
  const type = (value: string) =>
    fireEvent.change(screen.getByLabelText(/Certificate number/), { target: { value } });
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

  it('asks for a number, then for the right shape', () => {
    renderWithMessages(<VerifyForm />);
    submit();
    expect(screen.getByText('Enter the certificate number.')).toBeInTheDocument();
    type('USH-2026-WD-000004');
    submit();
    expect(
      screen.getByText(/Certificate numbers look like USH-2026-TRA-WD-000504/),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('opens the result for a typed number, however it was written', async () => {
    renderWithMessages(<VerifyForm />);
    type(' ush–2026–tra–wd–0004 ');
    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/verify/USH-2026-TRA-WD-0004'));
  });
});

describe('QrScanner (S7 scanning)', () => {
  const original = { mediaDevices: navigator.mediaDevices, detector: window.BarcodeDetector };
  const stream = { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream;

  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  });
  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: original.mediaDevices,
      configurable: true,
    });
    window.BarcodeDetector = original.detector;
    vi.restoreAllMocks();
  });

  const camera = (getUserMedia: () => Promise<MediaStream>) =>
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });

  it('explains a refused camera and offers to go back', async () => {
    camera(() => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })));
    const cancel = vi.fn();
    renderWithMessages(<QrScanner onFound={vi.fn()} onCancel={cancel} />);
    expect(await screen.findByText(/Camera access was refused/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalled();
  });

  it('skips codes that are not ours and opens the first certificate code', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    camera(() => Promise.resolve(stream));
    const reads = [
      'https://example.com/menu',
      'https://upskillshub.rw/verify/USH-2026-INT-ICT-0012',
    ];
    window.BarcodeDetector = class {
      static getSupportedFormats = async () => ['qr_code'];
      detect = async () => {
        const next = reads.shift();
        return next ? [{ rawValue: next }] : [];
      };
    } as unknown as typeof window.BarcodeDetector;
    const found = vi.fn();
    renderWithMessages(<QrScanner onFound={found} onCancel={vi.fn()} />);
    expect(await screen.findByText(/isn't from an Up Skills Hub certificate/)).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await waitFor(() => expect(found).toHaveBeenCalledWith('USH-2026-INT-ICT-0012'));
    vi.useRealTimers();
  });
});
