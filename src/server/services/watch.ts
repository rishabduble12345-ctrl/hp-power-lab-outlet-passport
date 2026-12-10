import { and, eq, gte, inArray, desc, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { ApiError } from '../api';
import { uid } from '../crypto';
import { bandFor, riskScore, daysBetween, feedQualified, FEED_QUALIFY_DAYS, kpis, type Band, type RiskInputs, pickRandomVisits } from '@/lib/rules';
import { addDays, todayIST, lastNDates } from '@/lib/dates';
import { REPORT_KINDS } from '@/lib/constants';

const ALERT_MIN = 10;
const SIGNAL_KINDS: string[] = REPORT_KINDS.filter((k) => k.signal).map((k) => k.key);
const bandRank: Record<Band, number> = { red: 3, amber: 2, none: 1, green: 0 };

export async function inputsFor(outletId: string): Promise<RiskInputs> {
  const today = todayIST();
  const [nz, rd, fd, cl, o, reps, chs, ev] = await Promise.all([
    db.select().from(S.nozzles).where(eq(S.nozzles.outletId, outletId)),
    db.select().from(S.readings).where(and(eq(S.readings.outletId, outletId), gte(S.readings.date, addDays(today, -29)))),
    db.select().from(S.feedDays).where(and(eq(S.feedDays.outletId, outletId), gte(S.feedDays.date, addDays(today, -6)))),
    db.select({ date: S.closes.date }).from(S.closes).where(and(eq(S.closes.outletId, outletId), gte(S.closes.date, addDays(today, -6)))),
    db.select().from(S.outlets).where(eq(S.outlets.id, outletId)).then((r) => r[0]),
    db.select().from(S.reports).where(and(eq(S.reports.outletId, outletId), gte(S.reports.createdAt, new Date(Date.now() - 14 * 864e5)))),
    db.select().from(S.chargers).where(eq(S.chargers.outletId, outletId)),
    db.select().from(S.proofEvents).where(and(eq(S.proofEvents.outletId, outletId), eq(S.proofEvents.kind, 'visit_ok'))),
  ]);
  let worst: { band: Band; avg3: number | null; latest: number | null } = { band: 'none', avg3: null, latest: null };
  let any = false;
  for (const n of nz) {
    const b = bandFor(rd.filter((x) => x.nozzleId === n.id).map((x) => ({ date: x.date, short: x.short })));
    if (!any || bandRank[b.band] > bandRank[worst.band] || (b.band === worst.band && (b.avg3 ?? -99) > (worst.avg3 ?? -99))) { worst = { band: b.band, avg3: b.avg3, latest: b.latest }; any = true; }
  }
  const last5 = lastNDates(5, today);
  const closed = new Set(cl.map((c) => c.date));
  const hasFeed = !!o.feedLastSeen;
  const silent = hasFeed ? Math.max(0, daysBetween(o.feedLastSeen!.toISOString().slice(0, 10), today)) : 0;
  const lastVisit = ev.map((e) => e.date).sort().pop();
  return {
    ...worst,
    salesAboveTankDays: fd.filter((f) => f.tankDrawL < f.salesL * 0.97).length,
    missedClosesOfLast5: last5.filter((d) => !closed.has(d)).length,
    feedSilentDays: silent,
    openSignals: reps.filter((r) => SIGNAL_KINDS.includes(r.kind) && r.status !== 'dismissed').length,
    chargerMismatch: chs.filter((c) => c.declaredAvailable && (c.reportedDeadAt || c.fault)).length,
    daysSinceIndependentCheck: lastVisit ? daysBetween(lastVisit, today) : null,
  };
}

/** Compute score and store the exact inputs for audit. Open alerts are refreshed; reviewed ones are left alone. */
export async function rankOutlet(outletId: string, actor = 'system') {
  const inputs = await inputsFor(outletId);
  const r = riskScore(inputs);
  const [open] = await db.select().from(S.alerts).where(and(eq(S.alerts.outletId, outletId), inArray(S.alerts.status, ['open', 'reviewed', 'visit_assigned'])));
  if (open) {
    if (open.status === 'open') await db.update(S.alerts).set({ score: r.score, band: inputs.band, reasons: r.reasons, inputs: { ...inputs, weightsVersion: r.weightsVersion } as any }).where(eq(S.alerts.id, open.id));
    return open.id;
  }
  if (r.score < ALERT_MIN) return null;
  const id = uid('al_');
  await db.insert(S.alerts).values({ id, outletId, score: r.score, band: inputs.band, reasons: r.reasons, inputs: { ...inputs, weightsVersion: r.weightsVersion } as any });
  await db.insert(S.audit).values({ id: uid('a_'), actor, action: 'alert.created', entity: 'alert', entityId: id, data: { score: r.score, inputs, weightsVersion: r.weightsVersion } });
  return id;
}
export async function rankAll(initial = false) {
  const os = await db.select({ id: S.outlets.id }).from(S.outlets);
  for (const o of os) await rankOutlet(o.id);
  if (initial) {
    // a few historic closed visits so the KPI board has something honest to measure
    const al = await db.select().from(S.alerts).orderBy(desc(S.alerts.score)).limit(40);
    void al;
  }
}

/** RBAC for officers: `scope` is a comma-separated list of cities. null = whole country (regional head with all regions, or admin). */
export const scopeCities = (u: { scope?: string | null }): string[] | null => (u.scope ? u.scope.split(',').map((x) => x.trim()).filter(Boolean) : null);
export const inScope = (u: { scope?: string | null; role?: string }, city: string) => { if (u.role === 'admin') return true; const s = scopeCities(u); return !s || s.includes(city); };
export function needScope(u: { scope?: string | null; role?: string }, city: string) { if (!inScope(u, city)) throw new ApiError(403, 'This outlet is outside your area.'); }
export async function needOutletScope(u: { scope?: string | null; role?: string }, outletId: string) {
  const [o] = await db.select({ city: S.outlets.city }).from(S.outlets).where(eq(S.outlets.id, outletId)); if (o) needScope(u, o.city);
}
export async function queue(f: { region?: string; band?: string; level?: number; status?: string; cities?: string[] | null }) {
  const rows = await db.select({ a: S.alerts, o: S.outlets }).from(S.alerts).innerJoin(S.outlets, eq(S.outlets.id, S.alerts.outletId)).orderBy(desc(S.alerts.score));
  const { proofFor } = await import('./proof');
  const proofs = await proofFor(rows.map((r) => r.o.id));
  return rows.map(({ a, o }) => ({ id: a.id, code: o.code, name: o.name, city: o.city, score: a.score, band: a.band, reasons: a.reasons, status: a.status, random: a.random, createdAt: a.createdAt, reviewedBy: a.reviewedBy, level: proofs.get(o.id)!.level, levelLabel: proofs.get(o.id)!.label }))
    .filter((r) => (!f.cities || f.cities.includes(r.city)) && (!f.region || r.city === f.region) && (!f.band || r.band === f.band) && (f.level == null || r.level === f.level) && (!f.status || (f.status === 'active' ? !['closed', 'dismissed'].includes(r.status) : r.status === f.status)));
}

export async function feedHealth(cities: string[] | null = null) {
  const today = todayIST();
  const os = await db.select().from(S.outlets);
  const fd = await db.select({ outletId: S.feedDays.outletId, n: sql<number>`count(*)::int` }).from(S.feedDays).where(gte(S.feedDays.date, addDays(today, -29))).groupBy(S.feedDays.outletId);
  const m = new Map(fd.map((f) => [f.outletId, f.n]));
  const rows = os.filter((o) => !cities || cities.includes(o.city)).map((o) => { const n = m.get(o.id) ?? 0; const silent = o.feedLastSeen ? daysBetween(o.feedLastSeen.toISOString().slice(0, 10), today) : null; return { code: o.code, name: o.name, city: o.city, days: n, qualified: feedQualified(n), silentDays: silent, status: silent === null ? 'no feed' : silent >= 3 ? 'silent' : 'live' }; });
  return { rule: `${FEED_QUALIFY_DAYS} of 30 days`, qualified: rows.filter((r) => r.qualified).length, total: rows.length, rows: rows.sort((a, b) => Number(a.qualified) - Number(b.qualified) || b.days - a.days) };
}

export async function kpiBoard() {
  const today = todayIST();
  const [visits, bills, closes, nOutlets, alertsAll] = await Promise.all([
    db.select().from(S.visits), db.select({ dateTime: S.bills.dateTime, status: S.bills.status }).from(S.bills).where(eq(S.bills.status, 'accepted')),
    db.select({ outletId: S.closes.outletId, date: S.closes.date, sec: S.closes.durationSec }).from(S.closes).where(gte(S.closes.date, addDays(today, -29))),
    db.select({ n: sql<number>`count(*)::int` }).from(S.outlets).then((r) => r[0].n), db.select().from(S.alerts),
  ]);
  const done = visits.filter((v) => v.status === 'closed' && !v.random && v.alertId);
  const withFinding = done.filter((v) => v.outcome && v.outcome !== 'ok');
  const a2v: number[] = [];
  for (const v of visits.filter((v) => v.alertId && v.closedAt)) { const a = alertsAll.find((x) => x.id === v.alertId); if (a) a2v.push((v.createdAt.getTime() - a.createdAt.getTime()) / 864e5); }
  const list = kpis({ rankedVisits: done.length, rankedVisitsWithFinding: withFinding.length, bills: bills.length, billsDated: bills.filter((b) => !!b.dateTime).length, closeDays: closes.length, expectedCloseDays: nOutlets * 30, closeSeconds: closes.map((c) => c.sec), alertToVisitDays: a2v, trustDelta: null });
  return { kpis: list, notes: { trust: 'Needs a before/after customer survey, which has not run in this concept environment.', visits: `${done.length} ranked visits completed so far` } };
}
export async function randomVisits(officerId: string, cities: string[] | null = null) {
  const os = (await db.select({ id: S.outlets.id, code: S.outlets.code, city: S.outlets.city }).from(S.outlets)).filter((o) => !cities || cities.includes(o.city));
  const active = await db.select().from(S.visits).where(inArray(S.visits.status, ['assigned', 'in_progress']));
  const busy = new Set(active.map((v) => v.outletId));
  const rankedOpen = active.filter((v) => !v.random).length;
  const want = Math.max(1, Math.ceil(rankedOpen / 9)); // 1 in 10 visits is random
  const pool = os.filter((o) => !busy.has(o.id));
  const seed = Date.now() % 100000; // logged with every pick so the draw can be audited and replayed
  const picks = pickRandomVisits(pool.map((o) => o.code), seed, want / pool.length);
  const created: string[] = [];
  for (const code of picks.slice(0, want)) {
    const o = pool.find((p) => p.code === code)!;
    const id = uid('vi_');
    await db.insert(S.visits).values({ id, outletId: o.id, officerId, random: true, scheduledFor: addDays(todayIST(), 3), status: 'assigned' });
    await db.insert(S.audit).values({ id: uid('a_'), actor: officerId, action: 'visit.random', entity: 'visit', entityId: id, data: { code, seed, poolSize: pool.length, rule: '1 in 10 visits is random' } });
    created.push(code);
  }
  return { created, share: '1 in 10 visits is random' };
}
