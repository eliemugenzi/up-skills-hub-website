import { render } from '@testing-library/react';
import { BoldText } from './bold-text';

describe('BoldText', () => {
  it('shows text between ** in bold and the rest as plain text', () => {
    const { container } = render(
      <p>
        <BoldText text="**Up Skills Hub** was founded by **A Founder** in Kigali." />
      </p>,
    );
    expect(container.textContent).toBe('Up Skills Hub was founded by A Founder in Kigali.');
    expect([...container.querySelectorAll('strong')].map((el) => el.textContent)).toEqual([
      'Up Skills Hub',
      'A Founder',
    ]);
  });

  it('never renders HTML from the text', () => {
    const { container } = render(<BoldText text="<em>hi</em> **there**" />);
    expect(container.querySelector('em')).toBeNull();
    expect(container.textContent).toBe('<em>hi</em> there');
  });
});
