import { describe, it, expect } from 'vitest';
import { bandFor, computeLevel, riskScore, kpis, pickRandomVisits, feedQualified } from '@/lib/rules';

const R = (arr: number[]) => arr.map((short, i) => ({ date: `2026-12-0${i + 1}`, short }));
describe('bands', () => {
  it('green when latest within 10 ml', () => expect(bandFor(R([2, 4, -6])).band).toBe('green'));
  it('amber when 3-day average >= 15 short', () => expect(bandFor(R([14, 16, 18])).band).toBe('amber'));
  it('not amber at 14.9 avg', () => expect(bandFor(R([14, 15, 15])).band).not.toBe('amber'));
  it('red when >25 short twice', () => expect(bandFor(R([5, 26, 8, 27])).band).toBe('red'));
  it('25 exactly is within legal tolerance (not red)', () => expect(bandFor(R([25, 25, 25])).band).toBe('amber'));
  it('one bad reading alone is not red', () => expect(bandFor(R([2, 30, 3])).band).toBe('green'));
  it('empty is none', () => expect(bandFor([]).band).toBe('none'));
});
describe('level transitions', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  it('no events = 0', () => expect(computeLevel([], now).level).toBe(0));
  it('crew = 1', () => expect(computeLevel([{ kind: 'crew', date: '2026-12-09' }], now).level).toBe(1));
  it('crew+feed = 2', () => expect(computeLevel([{ kind: 'crew', date: '2026-12-09' }, { kind: 'feed', date: '2026-12-09' }], now).level).toBe(2));
  it('visit ok = 3', () => expect(computeLevel([{ kind: 'crew', date: '2026-12-09' }, { kind: 'visit_ok', date: '2026-12-05' }], now).level).toBe(3));
  it('approved cert = 4', () => expect(computeLevel([{ kind: 'cert_approved', date: '2026-11-01', expires: '2027-11-01' }], now).level).toBe(4));
  it('expired cert falls back', () => expect(computeLevel([{ kind: 'cert_approved', date: '2025-01-01', expires: '2026-01-01' }, { kind: 'crew', date: '2026-12-09' }], now).level).toBe(1));
  it('visit >10 ml off resets to 0, even from 4', () => {
    const r = computeLevel([{ kind: 'cert_approved', date: '2026-11-01', expires: '2027-11-01' }, { kind: 'crew', date: '2026-12-09' }, { kind: 'visit_fail', date: '2026-12-10', mlOff: 14 }], now);
    expect(r.level).toBe(0); expect(r.date).toBe('2026-12-10');
  });
  it('exactly 10 ml off does not reset', () => expect(computeLevel([{ kind: 'crew', date: '2026-12-09' }, { kind: 'visit_fail', date: '2026-12-10', mlOff: 10 }], now).level).toBe(1));
  it('new crew record after reset restores level 1 only', () => {
    const r = computeLevel([{ kind: 'visit_ok', date: '2026-11-01' }, { kind: 'visit_fail', date: '2026-12-01', mlOff: 20 }, { kind: 'crew', date: '2026-12-09' }], now);
    expect(r.level).toBe(1);
  });
});
describe('watchtower', () => {
  it('ranks red above amber above clean and explains', () => {
    const base = { band: 'green' as const, avg3: 2, latest: 2, salesAboveTankDays: 0, missedClosesOfLast5: 0, feedSilentDays: 0, openSignals: 0, chargerMismatch: 0, daysSinceIndependentCheck: 30 };
    const red = riskScore({ ...base, band: 'red', avg3: 30 }), amber = riskScore({ ...base, band: 'amber', avg3: 17, salesAboveTankDays: 2, missedClosesOfLast5: 2 }), ok = riskScore(base);
    expect(red.score).toBeGreaterThan(ok.score); expect(amber.score).toBeGreaterThan(ok.score);
    expect(amber.reasons.join(' ')).toMatch(/3-day average 17 ml short/);
    expect(amber.reasons.join(' ')).toMatch(/2 of last 5 closes missed/);
  });
  it('random visits: about 1 in 10, deterministic', () => {
    const codes = Array.from({ length: 60 }, (_, i) => 'O' + i);
    expect(pickRandomVisits(codes, 7)).toHaveLength(6);
    expect(pickRandomVisits(codes, 7)).toEqual(pickRandomVisits(codes, 7));
  });
  it('feed qualified at 27 of 30', () => { expect(feedQualified(27)).toBe(true); expect(feedQualified(26)).toBe(false); });
  it('KPIs say Not enough data when unmeasurable', () => {
    const k = kpis({ rankedVisits: 0, rankedVisitsWithFinding: 0, bills: 0, billsDated: 0, closeDays: 0, expectedCloseDays: 0, closeSeconds: [], alertToVisitDays: [], trustDelta: null });
    expect(k.every((x) => x.value === 'Not enough data' && x.pass === null)).toBe(true);
  });
  it('KPI pass lines', () => {
    const k = kpis({ rankedVisits: 4, rankedVisitsWithFinding: 1, bills: 100, billsDated: 96, closeDays: 85, expectedCloseDays: 100, closeSeconds: [40, 50, 70], alertToVisitDays: [3, 5], trustDelta: 12 });
    expect(k.map((x) => x.pass)).toEqual([true, true, true, true, true, true]);
  });
});

import { RANK_WEIGHTS } from '@/lib/rules';
describe('versioned ranking weights', () => {
  it('records the weights version with every score and a changed weight changes the score', () => {
    const i = { band: 'amber' as const, avg3: 18, latest: 20, salesAboveTankDays: 0, missedClosesOfLast5: 0, feedSilentDays: 0, openSignals: 0, chargerMismatch: 0, daysSinceIndependentCheck: 10 };
    const a = riskScore(i);
    expect(a.weightsVersion).toBe(RANK_WEIGHTS.version);
    const b = riskScore(i, { ...RANK_WEIGHTS, version: 'test', amber: 40 });
    expect(b.weightsVersion).toBe('test'); expect(b.score).toBe(a.score + 10);
  });
});
