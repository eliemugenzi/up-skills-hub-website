import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Radio } from './checkbox';
import { Stars } from './stars';

describe('Stars', () => {
  it('fills stars to the nearest whole star and hides them from screen readers', () => {
    const { container } = render(<Stars value={3.6} />);
    const wrapper = container.firstElementChild!;
    expect(wrapper.getAttribute('aria-hidden')).toBe('true');
    const stars = wrapper.querySelectorAll('svg');
    expect(stars).toHaveLength(5);
    const filled = [...stars].filter((star) => star.getAttribute('fill') === 'currentColor');
    expect(filled).toHaveLength(4);
  });
});

describe('Radio', () => {
  it('is a labelled radio button', () => {
    const { getByRole } = render(<Radio id="r" name="g" label="Any rating" defaultChecked />);
    const radio = getByRole('radio', { name: 'Any rating' }) as HTMLInputElement;
    expect(radio.checked).toBe(true);
  });
});
