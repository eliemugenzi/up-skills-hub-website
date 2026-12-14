import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from './dialog';

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

describe('Dialog', () => {
  it('opens as a labelled modal and closes from its button', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Request a Service" closeLabel="Close">
        <p>Form</p>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Request a Service' });
    expect(dialog).toHaveAttribute('open');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks to close on Escape instead of closing by itself', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Menu" closeLabel="Close">
        <p>Links</p>
      </Dialog>,
    );
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalled();
  });

  it('stays closed when open is false', () => {
    render(
      <Dialog open={false} onClose={() => {}} title="Hidden" closeLabel="Close">
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
