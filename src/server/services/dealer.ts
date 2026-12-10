import { and, eq, gte, desc, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { uid } from '../crypto';
import { ApiError } from '../api';
import { todayIST, addDays, lastNDates } from '@/lib/dates';
import { rankOutlet } from './watch';
import { proofFor } from './proof';
import type { User } from '../auth';

export const EDIT_WINDOW_MS = 10 * 60_000;
export function dealerOutlet(u: User): string {
  if (!u.outletId) throw new ApiError(403, 'No outlet is linked to your account. Use your invite code to claim one.');
  return u.outletId;
}
export function needDealerRole(u: User, roles: string[]) {
  if (u.role === 'admin') return;
  if (!u.dealerRole || !roles.includes(u.dealerRole)) throw new ApiError(403, `Only ${roles.join(' or ')} can do this.`);
}

export async function closeSheet(outletId: string) {
  const today = todayIST();
  const [nz, chs, today_] = await Promise.all([
    db.select().from(S.nozzles).where(eq(S.nozzles.outletId, outletId)).orderBy(S.nozzles.number),
    db.select().from(S.chargers).where(eq(S.chargers.outletId, outletId)),
    db.select().from(S.closes).where(and(eq(S.closes.outletId, outletId), eq(S.closes.date, today))).then((r) => r[0] ?? null),
  ]);
  const hist = await db.select({ date: S.closes.date }).from(S.closes).where(and(eq(S.closes.outletId, outletId), gte(S.closes.date, addDays(today, -60))));
  const set = new Set(hist.map((h) => h.date));
  let d = set.has(today) ? today : addDays(today, -1), streak = 0;
  while (set.has(d)) { streak++; d = addDays(d, -1); }
  return {
    date: today, nozzles: nz.map((n) => ({ id: n.id, number: n.number, fuel: n.fuel, tank: n.tank })), tanks: [...new Set(nz.map((n) => n.tank))],
    chargers: chs.map((c) => ({ id: c.id, label: c.label, fault: !!c.fault })), streak,
    today: today_ ? { id: today_.id, data: today_.data, durationSec: today_.durationSec, editableUntil: today_.editableUntil.toISOString(), editable: Date.now() < today_.editableUntil.getTime() } : null,
  };
}

export interface CloseInput { date?: string; clientId?: string; durationSec: number; nozzles: { id: string; short: number }[]; water: Record<string, boolean>; chargers: Record<string, boolean> }
export async function submitClose(u: User, input: CloseInput) {
  const outletId = dealerOutlet(u);
  const today = todayIST();
  const date = input.date ?? today;
  if (date > today || date < addDays(today, -3)) throw new ApiError(400, 'Closes can be sent for today or the last 3 days only.');
  const nz = await db.select().from(S.nozzles).where(eq(S.nozzles.outletId, outletId));
  const ids = new Set(nz.map((n) => n.id));
  for (const r of input.nozzles) { if (!ids.has(r.id)) throw new ApiError(400, 'That nozzle does not belong to your outlet.'); if (r.short < -200 || r.short > 500) throw new ApiError(400, 'A reading beyond 200 ml over or 500 ml short looks like a typing mistake. Please check it.'); }
  if (input.nozzles.length !== nz.length) throw new ApiError(400, 'Please enter a reading for every nozzle.');
  const [existing] = await db.select().from(S.closes).where(and(eq(S.closes.outletId, outletId), eq(S.closes.date, date)));
  const now = new Date();
  const data = { nozzles: input.nozzles, water: input.water, chargers: input.chargers, clientId: input.clientId ?? null };
  let closeId: string, edited = false;
  if (existing) {
    if ((existing.data as any).clientId && (existing.data as any).clientId === input.clientId) return { ok: true, id: existing.id, duplicate: true, durationSec: existing.durationSec };
    if (now.getTime() > existing.editableUntil.getTime()) {
      await db.insert(S.audit).values({ id: uid('a_'), actor: u.id, action: 'close.edit_refused', entity: 'close', entityId: existing.id, data: { date } });
      throw new ApiError(409, 'This close is locked. The 10-minute edit window has ended. Ask your manager to raise it with HP if a reading was wrong.');
    }
    await db.insert(S.audit).values({ id: uid('a_'), actor: u.id, action: 'close.edit', entity: 'close', entityId: existing.id, data: { before: existing.data, after: data } });
    await db.update(S.closes).set({ data, userId: u.id }).where(eq(S.closes.id, existing.id));
    closeId = existing.id; edited = true;
    await db.delete(S.readings).where(and(eq(S.readings.outletId, outletId), eq(S.readings.date, date)));
    await db.delete(S.proofEvents).where(and(eq(S.proofEvents.outletId, outletId), eq(S.proofEvents.kind, 'crew'), eq(S.proofEvents.date, date)));
  } else {
    closeId = uid('c_');
    await db.insert(S.closes).values({ id: closeId, outletId, date, durationSec: Math.max(5, Math.min(900, Math.round(input.durationSec))), userId: u.id, data, editableUntil: new Date(now.getTime() + EDIT_WINDOW_MS) });
    await db.insert(S.audit).values({ id: uid('a_'), actor: u.id, action: 'close.submit', entity: 'close', entityId: closeId, data: { date } });
  }
  await db.insert(S.readings).values(input.nozzles.map((r) => ({ id: uid('r_'), nozzleId: r.id, outletId, date, short: r.short })));
  await db.insert(S.proofEvents).values(input.nozzles.map((r) => ({ id: uid('e_'), nozzleId: r.id, outletId, kind: 'crew', date })));
  for (const [cid, fault] of Object.entries(input.chargers)) await db.update(S.chargers).set({ fault, updatedAt: now, ...(fault ? {} : { reportedDeadAt: null }) }).where(and(eq(S.chargers.id, cid), eq(S.chargers.outletId, outletId)));
  await rankOutlet(outletId, u.id);
  const sheet = await closeSheet(outletId);
  return { ok: true, id: closeId, edited, durationSec: existing?.durationSec ?? Math.round(input.durationSec), streak: sheet.streak, editableUntil: existing?.editableUntil ?? new Date(now.getTime() + EDIT_WINDOW_MS) };
}

export async function dealerProof(outletId: string) {
  const p = [...(await proofFor([outletId], true)).values()][0];
  const certs = await db.select().from(S.certificates).where(eq(S.certificates.outletId, outletId)).orderBy(desc(S.certificates.createdAt));
  const [reqOpen] = await db.select().from(S.checkRequests).where(and(eq(S.checkRequests.outletId, outletId), eq(S.checkRequests.status, 'open')));
  const [o] = await db.select().from(S.outlets).where(eq(S.outlets.id, outletId));
  return { outlet: { code: o.code, name: o.name, outOfService: !!o.outOfService }, level: p.level, nozzles: p.nozzles, certificates: certs.map((c) => ({ id: c.id, nozzleId: c.nozzleId, refNo: c.refNo, status: c.status, issuedOn: c.issuedOn, expiresOn: c.expiresOn })), checkRequested: !!reqOpen };
}
export async function liveStatus(outletId: string) {
  const [ams, tg, votes, chs] = await Promise.all([
    db.select().from(S.amenities).where(eq(S.amenities.outletId, outletId)), db.select().from(S.statusToggles).where(eq(S.statusToggles.outletId, outletId)),
    db.select().from(S.amenityVotes).where(and(eq(S.amenityVotes.outletId, outletId), gte(S.amenityVotes.createdAt, new Date(Date.now() - 24 * 3600_000)))), db.select().from(S.chargers).where(eq(S.chargers.outletId, outletId)),
  ]);
  const gap = (k: string) => { const v = votes.filter((x) => x.key === k); return { yes: new Set(v.filter((x) => x.yes).map((x) => x.userId)).size, no: new Set(v.filter((x) => !x.yes).map((x) => x.userId)).size }; };
  return {
    amenities: ams.filter((a) => ['toilet', 'air', 'food', 'atm'].includes(a.key)).map((a) => ({ key: a.key, declared: a.declared, status: a.status, source: a.source, disputed: !!a.disputed, expiresAt: a.expiresAt, confirmedAt: a.confirmedAt, customers: gap(a.key) })),
    fuels: tg.filter((t) => t.key.startsWith('fuel:')).map((t) => ({ key: t.key, value: t.value, expiresAt: t.expiresAt })),
    chargers: chs.map((c) => ({ id: c.id, label: c.label, declaredAvailable: !!c.declaredAvailable, fault: !!c.fault, reportedDeadAt: c.reportedDeadAt })),
  };
}
export async function insights(outletId: string) {
  const reps = await db.select({ kind: S.reports.kind, createdAt: S.reports.createdAt, status: S.reports.status }).from(S.reports).where(eq(S.reports.outletId, outletId));
  const bills = await db.select({ n: sql<number>`count(*)::int` }).from(S.bills).where(and(eq(S.bills.outletId, outletId), eq(S.bills.status, 'accepted'), gte(S.bills.createdAt, new Date(Date.now() - 30 * 864e5))));
  const stamps = await db.select({ n: sql<number>`count(distinct user_id)::int` }).from(S.stamps).where(and(eq(S.stamps.outletId, outletId), gte(S.stamps.date, addDays(todayIST(), -30))));
  const byKind: Record<string, number> = {}; for (const r of reps) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
  return { reportsByKind: byKind, reportsOpen: reps.filter((r) => r.status === 'open').length, billsLast30: bills[0].n, visitorsLast30: stamps[0].n, note: 'Counts only. Customer identities are never shown to dealers.' };
}
