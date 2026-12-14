import { fireEvent, render, screen } from '@testing-library/react';
import { FileUpload, formatFileSize } from './file-upload';

const texts = {
  drop: 'Drag and drop your CV here, or',
  browse: 'browse file',
  choose: 'Choose file',
  remove: (name: string) => `Remove ${name}`,
};

describe('FileUpload', () => {
  it('labels the input and reports a chosen file', () => {
    const onFileChange = vi.fn();
    render(
      <FileUpload
        id="cv"
        label="CV"
        required
        helper="PDF, max 5 MB"
        file={null}
        onFileChange={onFileChange}
        texts={texts}
      />,
    );
    const input = screen.getByLabelText(/^CV/);
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAccessibleDescription('PDF, max 5 MB');
    const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFileChange).toHaveBeenCalledWith(file);
  });

  it('accepts a dropped file', () => {
    const onFileChange = vi.fn();
    render(
      <FileUpload
        id="cv"
        label="CV"
        helper="PDF"
        file={null}
        onFileChange={onFileChange}
        texts={texts}
      />,
    );
    const file = new File(['x'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.drop(screen.getByText('browse file'), { dataTransfer: { files: [file] } });
    expect(onFileChange).toHaveBeenCalledWith(file);
  });

  it('shows the chosen file with a remove button, and an error', () => {
    const onFileChange = vi.fn();
    const file = new File(['x'.repeat(2048)], 'cv.pdf', { type: 'application/pdf' });
    render(
      <FileUpload
        id="letter"
        variant="compact"
        label="Letter"
        helper="Optional"
        error="Upload a PDF file."
        file={file}
        onFileChange={onFileChange}
        texts={texts}
      />,
    );
    expect(screen.getByText('cv.pdf · 2 KB')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Letter/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Upload a PDF file.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove cv.pdf' }));
    expect(onFileChange).toHaveBeenCalledWith(null);
  });

  it('formats sizes', () => {
    expect(formatFileSize(420 * 1024)).toBe('420 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});
