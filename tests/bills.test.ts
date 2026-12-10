import { describe, it, expect } from 'vitest';
import { checkMath, checkRate, checkDate, findDuplicate, hamming, samePhotographedBill, PHASH_MAX_BITS } from '@/lib/billchecks';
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

describe('perceptual-hash duplicate detection', () => {
  const h = (n: number) => n.toString(16).padStart(64, '0');
  const base = { outletCode: 'KOL-01', dateTime: '2026-12-09T10:00:00+05:30', product: 'Petrol', litres: 10, rate: 100, amount: 1000, pump: 1, billNo: null };
  const prior = { id: 'b1', userId: 'u1', outletId: 'o1', billNo: null, imageHash: 'AAA', dateTime: '2026-12-09T09:58:00+05:30', amount: 1000, phash: h(0) };
  it('counts differing bits', () => {
    expect(hamming(h(0), h(0))).toBe(0);
    expect(hamming(h(0), h(0b1011))).toBe(3);
    expect(hamming(null, h(0))).toBe(Infinity);
    expect(hamming('ab', 'abc')).toBe(Infinity);
  });
  it('catches a re-photographed copy: look-alike image, same outlet, same day, same amount', () => {
    expect(samePhotographedBill({ ...base, outletId: 'o1', phash: h(0b111) }, prior)).toBe(true);
    expect(findDuplicate({ ...base, outletId: 'o1', imageHash: 'BBB', phash: h(0b111) }, [prior])?.id).toBe('b1');
  });
  it('does not flag different bills that merely share a template', () => {
    expect(samePhotographedBill({ ...base, outletId: 'o1', amount: 1200, phash: h(0b111) }, prior)).toBe(false); // other amount
    expect(samePhotographedBill({ ...base, outletId: 'o2', phash: h(0b111) }, prior)).toBe(false);                // other outlet
    expect(samePhotographedBill({ ...base, outletId: 'o1', dateTime: '2026-12-08T10:00:00+05:30', phash: h(0b111) }, prior)).toBe(false); // other day
    expect(samePhotographedBill({ ...base, outletId: 'o1', phash: h((1 << (PHASH_MAX_BITS + 1)) - 1) }, prior)).toBe(false); // images differ too much
  });
});
