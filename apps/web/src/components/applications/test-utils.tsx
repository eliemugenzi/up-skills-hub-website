import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import common from '../../../messages/en/common.json';
import course from '../../../messages/en/registration.json';
import courseCard from '../../../messages/en/course-card.json';

const messages = { ...common, ...course, ...courseCard };

/** Renders with the English messages the application forms use. */
export function renderWithMessages(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}
