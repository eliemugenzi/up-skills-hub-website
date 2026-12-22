import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import auth from '../../../messages/en/auth.json';
import common from '../../../messages/en/common.json';

/** Renders with the English messages the auth screens use. */
export function renderWithAuthMessages(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ ...common, ...auth }}>
      {ui}
    </NextIntlClientProvider>,
  );
}
