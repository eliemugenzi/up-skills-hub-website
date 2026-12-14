import { HONEYPOT_FIELD } from '@up-skills-hub/shared';
import { type BaseSyntheticEvent } from 'react';

/** Value of the hidden honeypot field in the form that fired a submit event. */
export function readHoneypot(event?: BaseSyntheticEvent): string {
  const form = event?.target;
  if (!(form instanceof HTMLFormElement)) return '';
  const value = new FormData(form).get(HONEYPOT_FIELD);
  return typeof value === 'string' ? value : '';
}
