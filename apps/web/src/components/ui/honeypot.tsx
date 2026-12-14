import { HONEYPOT_FIELD } from '@up-skills-hub/shared';
import { type ComponentProps } from 'react';

/**
 * Spam trap for public forms (FR-CNT-02): a field people never see or reach
 * with the keyboard. Bots that fill it in are dropped by the server action.
 */
export function Honeypot(props: Omit<ComponentProps<'input'>, 'name' | 'type'>) {
  return (
    <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
      <label htmlFor={`hp-${HONEYPOT_FIELD}`}>Leave this field empty</label>
      <input
        id={`hp-${HONEYPOT_FIELD}`}
        type="text"
        name={HONEYPOT_FIELD}
        tabIndex={-1}
        autoComplete="off"
        {...props}
      />
    </div>
  );
}
