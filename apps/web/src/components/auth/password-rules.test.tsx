import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PasswordRules } from './password-rules';
import { renderWithAuthMessages } from './test-utils';

describe('PasswordRules (FR-AUTH-03)', () => {
  it('says in words which rules are met', () => {
    renderWithAuthMessages(<PasswordRules id="rules" value="abcdefgh" />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('At least 8 characters: done');
    expect(items[1]).toHaveTextContent('A letter: done');
    expect(items[2]).toHaveTextContent('A number: not yet');
    expect(screen.getByText('Fair')).toBeInTheDocument();
  });

  it('rates a password that meets every rule as strong', () => {
    renderWithAuthMessages(<PasswordRules id="rules" value="Kigali2026" />);
    expect(screen.getByText('Strong')).toBeInTheDocument();
  });
});
