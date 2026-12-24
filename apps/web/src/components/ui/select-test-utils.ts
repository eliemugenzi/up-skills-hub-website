import { fireEvent, within } from '@testing-library/react';

/** Opens a Select (the combobox) and clicks the option with this name, as a person would. */
export function chooseOption(control: HTMLElement, option: string | RegExp): void {
  fireEvent.click(control);
  const list = document.getElementById(control.getAttribute('aria-controls') ?? '');
  if (!list) throw new Error('The Select did not open its list.');
  fireEvent.click(within(list).getByRole('option', { name: option }));
}
