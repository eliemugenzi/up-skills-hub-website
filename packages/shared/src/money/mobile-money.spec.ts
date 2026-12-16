import { describe, expect, it } from 'vitest';
import { mobileMoneyDialString } from './mobile-money.js';

describe('mobileMoneyDialString', () => {
  it('wraps the merchant code in the MoMo Pay USSD string', () => {
    expect(mobileMoneyDialString('1329338')).toBe('*182*8*1*1329338#');
    expect(mobileMoneyDialString(' 1329338 ')).toBe('*182*8*1*1329338#');
  });
});
