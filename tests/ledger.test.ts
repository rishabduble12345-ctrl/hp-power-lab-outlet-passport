import { describe, it, expect } from 'vitest';
import { makeTx, balances, isBalanced, canSpend, ISSUANCE, userAccount, REDEMPTION, tierFor } from '@/lib/ledger';
describe('points ledger', () => {
  it('every transaction nets to zero', () => {
    const e = [...makeTx('1', ISSUANCE, userAccount('u'), 50), ...makeTx('2', ISSUANCE, userAccount('u'), 20), ...makeTx('3', userAccount('u'), REDEMPTION, 30)];
    expect(isBalanced(e)).toBe(true);
    expect(balances(e).get(userAccount('u'))).toBe(40);
    expect(balances(e).get(ISSUANCE)).toBe(-70);
  });
  it('rejects bad amounts', () => { expect(() => makeTx('x', 'a', 'b', 0)).toThrow(); expect(() => makeTx('x', 'a', 'b', 1.5)).toThrow(); expect(() => makeTx('x', 'a', 'a', 5)).toThrow(); });
  it('cannot overspend', () => { const e = makeTx('1', ISSUANCE, userAccount('u'), 10); expect(canSpend(e, 'u', 11)).toBe(false); expect(canSpend(e, 'u', 10)).toBe(true); });
  it('tiers', () => { expect(tierFor(0).name).toBe('Bronze'); expect(tierFor(300).name).toBe('Silver'); expect(tierFor(900).name).toBe('Gold'); });
});
