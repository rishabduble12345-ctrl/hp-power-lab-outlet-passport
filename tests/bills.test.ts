import { describe, it, expect } from 'vitest';
import { checkMath, checkRate, checkDate, findDuplicate } from '@/lib/billchecks';
const B = { outletCode: 'HPL-001', dateTime: '2026-12-09T10:00:00+05:30', product: 'Petrol', litres: 10, rate: 100, amount: 1000, pump: 3, billNo: 'B-1' };
describe('bill checks', () => {
  it('math', () => { expect(checkMath(B).ok).toBe(true); expect(checkMath({ ...B, amount: 1200 }).ok).toBe(false); });
  it('rate vs published', () => { expect(checkRate(B, 100.5).ok).toBe(true); expect(checkRate(B, 108).ok).toBe(false); });
  it('date window', () => { const now = new Date('2026-12-10T00:00:00Z'); expect(checkDate(B, now).ok).toBe(true); expect(checkDate({ ...B, dateTime: '2026-11-01T10:00:00Z' }, now).ok).toBe(false); expect(checkDate({ ...B, dateTime: null }, now).ok).toBe(false); });
  it('duplicate by image hash', () => {
    const prior = [{ id: 'p', userId: 'u', outletId: 'o', billNo: 'X', imageHash: 'h1', dateTime: null, amount: 1 }];
    expect(findDuplicate({ ...B, outletId: 'o', imageHash: 'h1' }, prior)?.id).toBe('p');
    expect(findDuplicate({ ...B, outletId: 'o', imageHash: 'h2' }, prior)).toBeNull();
  });
  it('duplicate by outlet + bill number + date', () => {
    const prior = [{ id: 'p', userId: 'u2', outletId: 'o', billNo: 'b-1', imageHash: 'zz', dateTime: '2026-12-09T09:00:00Z', amount: 1000 }];
    expect(findDuplicate({ ...B, outletId: 'o', imageHash: 'new' }, prior)?.id).toBe('p');
    expect(findDuplicate({ ...B, outletId: 'other', imageHash: 'new' }, prior)).toBeNull();
  });
});
