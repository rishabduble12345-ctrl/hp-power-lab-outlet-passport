/**
 * Rules engine: pure functions, no I/O. Units: millilitres SHORT in a 5 L test
 * (positive = short delivery, negative = over-delivery). Legal tolerance 25 ml (±0.5% of 5 L).
 */
import type { Level } from './claims';

export const TEST_VOLUME_ML = 5000;
export const LEGAL_TOLERANCE_ML = 25;
export const GREEN_ML = 10;
export const AMBER_AVG_ML = 15;
export const RESET_ML = 10;

export type Band = 'green' | 'amber' | 'red' | 'none';
export interface Reading { date: string; short: number }

export const BAND_RULES = {
  green: 'Green: the latest 5 L reading is within 10 ml of 5 litres.',
  amber: 'Amber: the 3-day average is 15 ml or more short.',
  red: 'Red: more than 25 ml short on two readings (25 ml is the legal ±0.5%).',
  none: 'No band: readings are between bands, or there are not enough of them.',
};

/** readings oldest → newest */
export function bandFor(readings: Reading[]): { band: Band; avg3: number | null; latest: number | null; reason: string } {
  if (!readings.length) return { band: 'none', avg3: null, latest: null, reason: 'No readings yet' };
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1].short;
  const last3 = sorted.slice(-3);
  const avg3 = last3.reduce((s, r) => s + r.short, 0) / last3.length;
  const redCount = sorted.slice(-5).filter((r) => r.short > LEGAL_TOLERANCE_ML).length;
  if (redCount >= 2) return { band: 'red', avg3, latest, reason: `${redCount} of the last 5 readings were more than 25 ml short` };
  if (last3.length >= 3 && avg3 >= AMBER_AVG_ML) return { band: 'amber', avg3, latest, reason: `3-day average ${Math.round(avg3)} ml short` };
  if (Math.abs(latest) <= GREEN_ML) return { band: 'green', avg3, latest, reason: `Latest reading ${latest} ml off` };
  return { band: 'none', avg3, latest, reason: `Latest reading ${latest} ml off, between bands` };
}

export type ProofEvent =
  | { kind: 'crew'; date: string }
  | { kind: 'feed'; date: string }
  | { kind: 'visit_ok'; date: string }
  | { kind: 'visit_fail'; date: string; mlOff: number }
  | { kind: 'cert_approved'; date: string; expires: string }
  | { kind: 'cert_revoked'; date: string };

export interface LevelResult { level: Level; date: string | null; why: string; next: string }

/** Ladder transitions. A visit finding >10 ml off resets to level 0 until new evidence arrives AFTER the visit. */
export function computeLevel(events: ProofEvent[], now: Date = new Date()): LevelResult {
  const ev = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const today = now.toISOString().slice(0, 10);
  let resetAt: string | null = null;
  for (const e of ev) if (e.kind === 'visit_fail' && Math.abs(e.mlOff) > RESET_ML) resetAt = e.date;
  const after = (d: string) => (resetAt ? d > resetAt : true);
  const last = (k: ProofEvent['kind']) => [...ev].reverse().find((e) => e.kind === k && after(e.date));
  const revoked = last('cert_revoked');
  const cert = [...ev].reverse().find((e) => e.kind === 'cert_approved') as Extract<ProofEvent, { kind: 'cert_approved' }> | undefined;
  if (cert && cert.expires >= today && (!resetAt || cert.date > resetAt) && !(revoked && revoked.date >= cert.date))
    return { level: 4, date: cert.date, why: `Approved certificate valid to ${cert.expires}`, next: 'Renew the certificate before it expires.' };
  const ok = last('visit_ok');
  if (ok && daysBetween(ok.date, today) <= 180)
    return { level: 3, date: ok.date, why: 'Independent visit within tolerance', next: 'Upload a test-centre certificate for admin approval to reach the top level.' };
  const feed = last('feed');
  const crew = last('crew');
  if (feed && crew && daysBetween(feed.date, today) <= 7 && daysBetween(crew.date, today) <= 3)
    return { level: 2, date: feed.date, why: 'System data lines up with crew record', next: 'Request an independent check by an HP officer.' };
  if (crew && daysBetween(crew.date, today) <= 7)
    return { level: 1, date: crew.date, why: 'Crew recorded the daily 5 L test', next: 'Keep the outlet feed qualified (27 of 30 days) to reach System-recorded.' };
  if (resetAt) return { level: 0, date: resetAt, why: 'A visit found this nozzle more than 10 ml off in a 5 L test', next: 'Fix the nozzle, then close daily again.' };
  return { level: 0, date: null, why: 'No record', next: 'Record the daily 5 L test to reach Crew-recorded.' };
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

/** Feed health: an outlet is "qualified" with data on at least 27 of the last 30 days. */
export const FEED_QUALIFY_DAYS = 27;
export const feedQualified = (daysWithData: number) => daysWithData >= FEED_QUALIFY_DAYS;

// ---------- Watchtower ranking ----------
export interface RiskInputs {
  band: Band; avg3: number | null; latest: number | null;
  salesAboveTankDays: number; missedClosesOfLast5: number;
  feedSilentDays: number; openSignals: number; chargerMismatch: number;
  daysSinceIndependentCheck: number | null;
}
export interface RiskResult { score: number; reasons: string[]; weightsVersion: string }
/** Versioned ranking weights. Change a number, bump `version`; every stored alert records the version it was ranked with. */
export const RANK_WEIGHTS = {
  version: '2026.1',
  red: 50, amber: 30, belowAmber: 8, belowAmberAvgMl: 8,
  salesAboveTankPerDay: 8, salesAboveTankCap: 20,
  missedCloses: 6, missedClosesPerClose: 2, missedClosesMin: 2,
  feedSilent: 15, feedSilentDays: 3,
  signalPer: 5, signalCap: 15,
  chargerMismatch: 10,
  neverChecked: 3, staleCheck: 3, staleCheckDays: 120,
} as const;
/** Rank only. Never fines, suspends or shames. The score is internal and never exposed publicly. */
export type RankWeights = { [K in keyof typeof RANK_WEIGHTS]: K extends 'version' ? string : number };
export function riskScore(i: RiskInputs, w: RankWeights = RANK_WEIGHTS): RiskResult {
  let score = 0; const reasons: string[] = [];
  if (i.band === 'red') { score += w.red; reasons.push('Red band: more than 25 ml short on two readings'); }
  else if (i.band === 'amber') { score += w.amber; reasons.push(`3-day average ${Math.round(i.avg3 ?? 0)} ml short`); }
  else if (i.avg3 !== null && i.avg3 > w.belowAmberAvgMl) { score += w.belowAmber; reasons.push(`3-day average ${Math.round(i.avg3)} ml short (below amber)`); }
  if (i.salesAboveTankDays > 0) { score += Math.min(w.salesAboveTankCap, i.salesAboveTankDays * w.salesAboveTankPerDay); reasons.push(`sales above tank draw on ${i.salesAboveTankDays} day${i.salesAboveTankDays > 1 ? 's' : ''}`); }
  if (i.missedClosesOfLast5 >= w.missedClosesMin) { score += w.missedCloses + i.missedClosesOfLast5 * w.missedClosesPerClose; reasons.push(`${i.missedClosesOfLast5} of last 5 closes missed`); }
  if (i.feedSilentDays >= w.feedSilentDays) { score += w.feedSilent; reasons.push(`feed silent for ${i.feedSilentDays} days`); }
  if (i.openSignals > 0) { score += Math.min(w.signalCap, i.openSignals * w.signalPer); reasons.push(`${i.openSignals} customer signal${i.openSignals > 1 ? 's' : ''} in 14 days`); }
  if (i.chargerMismatch > 0) { score += w.chargerMismatch; reasons.push('charger shown available but reported dead'); }
  if (i.daysSinceIndependentCheck === null) { score += w.neverChecked; reasons.push('never independently checked'); }
  else if (i.daysSinceIndependentCheck > w.staleCheckDays) { score += w.staleCheck; reasons.push(`last independent check ${i.daysSinceIndependentCheck} days ago`); }
  return { score: Math.min(100, score), reasons, weightsVersion: w.version };
}

/** Deterministic random-visit pick: 1 in 10 visits is random. */
export function pickRandomVisits(codes: string[], seed: number, fraction = 0.1): string[] {
  const n = Math.max(1, Math.ceil(codes.length * fraction));
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const pool = [...codes];
  const out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

// ---------- Pilot KPIs ----------
export const PASS_LINES = { hitRate: 0.25, billsDated: 0.95, daysClosed: 0.8, medianCloseSec: 60, alertToVisitDays: 7, trustPoints: 10 };
export interface KpiInput {
  rankedVisits: number; rankedVisitsWithFinding: number;
  bills: number; billsDated: number; closeDays: number; expectedCloseDays: number; closeSeconds: number[];
  alertToVisitDays: number[]; trustDelta: number | null;
}
export interface Kpi { key: string; label: string; value: string; pass: boolean | null; line: string }
const median = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function kpis(i: KpiInput): Kpi[] {
  const pct = (n: number, d: number) => (d ? n / d : null);
  const hit = pct(i.rankedVisitsWithFinding, i.rankedVisits);
  const dated = pct(i.billsDated, i.bills);
  const closed = pct(i.closeDays, i.expectedCloseDays);
  const med = median(i.closeSeconds);
  const a2v = median(i.alertToVisitDays);
  const f = (v: number | null, s: (x: number) => string) => (v === null ? 'Not enough data' : s(v));
  const P = (v: number | null, ok: (x: number) => boolean) => (v === null ? null : ok(v));
  return [
    { key: 'hit', label: 'Ranked-visit hit rate', value: f(hit, (x) => `${Math.round(x * 100)}%`), pass: P(hit, (x) => x >= PASS_LINES.hitRate), line: '25% or more' },
    { key: 'dated', label: 'Bills with a date', value: f(dated, (x) => `${Math.round(x * 100)}%`), pass: P(dated, (x) => x >= PASS_LINES.billsDated), line: '95% or more' },
    { key: 'closed', label: 'Days closed', value: f(closed, (x) => `${Math.round(x * 100)}%`), pass: P(closed, (x) => x >= PASS_LINES.daysClosed), line: '80% or more' },
    { key: 'median', label: 'Median close time', value: f(med, (x) => `${Math.round(x)} s`), pass: P(med, (x) => x < PASS_LINES.medianCloseSec), line: 'under 60 s' },
    { key: 'a2v', label: 'Alert-to-visit (median)', value: f(a2v, (x) => `${x.toFixed(1)} days`), pass: P(a2v, (x) => x <= PASS_LINES.alertToVisitDays), line: '7 days or less' },
    { key: 'trust', label: 'Customer trust change', value: f(i.trustDelta, (x) => `${x >= 0 ? '+' : ''}${x} pts`), pass: P(i.trustDelta, (x) => x >= PASS_LINES.trustPoints), line: '+10 points' },
  ];
}
