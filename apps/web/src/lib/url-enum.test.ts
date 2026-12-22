import { describe, expect, it } from 'vitest';
import { fromUrlValue, toUrlValue } from './url-enum';

const CATEGORIES = ['SOFTWARE_DEVELOPMENT', 'AI_DATA'] as const;

describe('url-enum', () => {
  it('shows enum values in lower kebab-case', () => {
    expect(toUrlValue('SOFTWARE_DEVELOPMENT')).toBe('software-development');
    expect(toUrlValue('EMPLOYER')).toBe('employer');
  });

  it('reads them back, accepting only known values', () => {
    expect(fromUrlValue(CATEGORIES, 'software-development')).toBe('SOFTWARE_DEVELOPMENT');
    expect(fromUrlValue(CATEGORIES, 'AI_DATA')).toBe('AI_DATA');
    expect(fromUrlValue(CATEGORIES, 'cooking')).toBeNull();
    expect(fromUrlValue(CATEGORIES, undefined)).toBeNull();
  });
});
