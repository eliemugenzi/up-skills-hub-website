import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en/file-preview.json';
import { FilePreview } from './file-preview';

vi.mock('./pdf-pages', () => ({
  PdfPages: ({ title }: { title: string }) => <p>PDF pages of {title}</p>,
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

const renderPreview = (contentType: 'image/png' | 'application/pdf') =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <FilePreview
        src="/api/files/proof"
        contentType={contentType}
        title="Payment proof · Test Applicant"
        downloadName="test-applicant-payment-proof.png"
      >
        View payment proof
      </FilePreview>
    </NextIntlClientProvider>,
  );

describe('FilePreview', () => {
  it('shows an image in the app, with an optional download', () => {
    renderPreview('image/png');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View payment proof' }));

    const dialog = screen.getByRole('dialog', { name: 'Payment proof · Test Applicant' });
    expect(screen.getByRole('img', { name: 'Payment proof · Test Applicant' })).toHaveAttribute(
      'src',
      '/api/files/proof',
    );
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute(
      'download',
      'test-applicant-payment-proof.png',
    );
    expect(dialog.querySelector('a[target="_blank"]')).toBeNull();
  });

  it('says so when the image cannot be shown', () => {
    renderPreview('image/png');
    fireEvent.click(screen.getByRole('button', { name: 'View payment proof' }));
    fireEvent.error(screen.getByRole('img', { name: 'Payment proof · Test Applicant' }));
    expect(screen.getByText(/could not be shown here/)).toBeInTheDocument();
  });

  it('draws PDFs in the viewer', async () => {
    renderPreview('application/pdf');
    fireEvent.click(screen.getByRole('button', { name: 'View payment proof' }));
    expect(
      await screen.findByText('PDF pages of Payment proof · Test Applicant'),
    ).toBeInTheDocument();
  });
});
