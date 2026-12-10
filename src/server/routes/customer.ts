import { z } from 'zod';
import { and, eq, gte, desc, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { route, ApiError, flagOn } from '../api';
import { uid } from '../crypto';
import { AMENITIES, REPORT_KINDS } from '@/lib/constants';
import { award, passport, redeem } from '../services/rewards';
import { extract, confirm, geofence } from '../services/bills';
import { POINTS } from '@/lib/ledger';
import { notificationProvider, storage } from '../providers';
import { cleanImage } from '../imaging';
import { rankOutlet } from '../services/watch';
import { cookies } from 'next/headers';

async function outletByCode(code: string) {
  const [o] = await db.select().from(S.outlets).where(eq(S.outlets.code, code.toUpperCase()));
  if (!o) throw new ApiError(404, 'We could not find that outlet.');
  return o;
}

// ---- amenity confirmations: "Toilet usable? yes/no" ----
route('POST outlets/:code/confirm', {
  auth: 'any', limit: ['vote', 12, 3600], schema: z.object({ key: z.enum(['toilet', 'air', 'food', 'atm']), yes: z.boolean(), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }),
  run: async ({ p, body, user }) => {
    const o = await outletByCode(p.code);
    const g = geofence(o, body.lat != null && body.lng != null ? { lat: body.lat, lng: body.lng } : null);
    if (g && !g.ok) throw new ApiError(400, `Your phone says you are ${g.km.toFixed(1)} km from this outlet. Confirmations count only from the forecourt. You can turn location off to answer from a QR scan instead.`);
    const since = new Date(Date.now() - 24 * 3600_000);
    const [mine] = await db.select().from(S.amenityVotes).where(and(eq(S.amenityVotes.outletId, o.id), eq(S.amenityVotes.key, body.key), eq(S.amenityVotes.userId, user!.id), gte(S.amenityVotes.createdAt, new Date(Date.now() - 12 * 3600_000))));
    if (mine) throw new ApiError(429, 'You already answered this for this outlet. You can answer again in 12 hours.');
    await db.insert(S.amenityVotes).values({ id: uid('av_'), outletId: o.id, key: body.key, userId: user!.id, yes: body.yes });
    const votes = await db.select().from(S.amenityVotes).where(and(eq(S.amenityVotes.outletId, o.id), eq(S.amenityVotes.key, body.key), gte(S.amenityVotes.createdAt, since)));
    const latest = new Map<string, boolean>(); for (const v of votes.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) latest.set(v.userId, v.yes);
    const yes = [...latest.values()].filter(Boolean).length, no = [...latest.values()].filter((x) => !x).length;
    const [am] = await db.select().from(S.amenities).where(and(eq(S.amenities.outletId, o.id), eq(S.amenities.key, body.key)));
    let state: 'pending' | 'customer_confirmed' | 'disputed' = 'pending';
    if (am) {
      const customerState = yes >= 2 && yes > no ? 'working' : no >= 2 && no > yes ? 'not_working' : null;
      const declaredYes = am.declared === 'yes';
      if (customerState) {
        const disputed = declaredYes !== (customerState === 'working');
        await db.update(S.amenities).set({ status: customerState, source: 'customers', confirmedAt: new Date(), disputed }).where(and(eq(S.amenities.outletId, o.id), eq(S.amenities.key, body.key)));
        state = disputed ? 'disputed' : 'customer_confirmed';
        if (disputed) await notificationProvider.send({ outletId: o.id, title: `${AMENITIES.find((a) => a.key === body.key)!.label}: status disputed`, body: `Customers report this as ${customerState === 'working' ? 'working' : 'not working'} while it is declared ${declaredYes ? 'working' : 'unavailable'}. Please check and update it.` });
      } else if (yes >= 1 && no >= 1) {
        await db.update(S.amenities).set({ disputed: true }).where(and(eq(S.amenities.outletId, o.id), eq(S.amenities.key, body.key)));
        state = 'disputed';
        await notificationProvider.send({ outletId: o.id, title: `${AMENITIES.find((a) => a.key === body.key)!.label}: customers disagree`, body: 'Two customers gave different answers. Please check and update the status.' });
      }
    }
    const [{ n }] = (await db.execute(sql`select count(*)::int as n from ledger where account = ${'user:' + user!.id} and reason = 'amenity' and created_at > now() - interval '24 hours'`)).rows as any[];
    const pts = n < 3 ? await award(user!.id, POINTS.amenity, 'amenity', o.id) : 0;
    return { ok: true, state, points: pts, tally: { yes, no }, message: state === 'pending' ? 'Thanks. One more independent confirmation will mark this as customer-confirmed.' : state === 'disputed' ? 'Thanks. This answer differs from what the outlet declared, so it is marked disputed and the dealer has been told.' : 'Thanks. This is now customer-confirmed.' };
  },
});

// ---- reports ----
route('POST reports', {
  auth: 'any', limit: ['rep', 8, 3600],
  run: async ({ body, user }) => {
    const parsed = z.object({ outlet: z.string().max(20), kind: z.enum(REPORT_KINDS.map((r) => r.key) as [string, ...string[]]), text: z.string().max(500).optional(), nozzle: z.coerce.number().int().min(1).max(12).optional() }).parse(body);
    const o = await outletByCode(parsed.outlet);
    let fileId: string | null = null;
    if (body.photo instanceof File && body.photo.size) {
      if (body.photo.size > 5 * 1024 * 1024) throw new ApiError(400, 'That photo is larger than 5 MB.');
      const c = cleanImage(Buffer.from(await body.photo.arrayBuffer()));
      if (!c) throw new ApiError(400, 'Please attach a JPEG or PNG photo.');
      fileId = await storage.put(c.buf, c.mime, 90);
    }
    const text = (parsed.text ?? '').trim();
    const needsReview = /\b\d{10}\b|https?:\/\/|\b(idiot|stupid|thief|cheat(er)?|fraud|scam)\b/i.test(text);
    const id = uid('rp_');
    await db.insert(S.reports).values({ id, userId: user!.id, outletId: o.id, kind: parsed.kind, text, nozzle: parsed.nozzle ?? null, fileId, moderation: needsReview ? 'review' : 'ok' });
    const kind = REPORT_KINDS.find((k) => k.key === parsed.kind)!;
    if (parsed.kind === 'charger_dead') {
      const dead = await db.select({ u: S.reports.userId }).from(S.reports).where(and(eq(S.reports.outletId, o.id), eq(S.reports.kind, 'charger_dead'), gte(S.reports.createdAt, new Date(Date.now() - 24 * 3600_000))));
      if (new Set(dead.map((d) => d.u)).size >= 2) {
        const cs = await db.select().from(S.chargers).where(eq(S.chargers.outletId, o.id)).orderBy(S.chargers.id);
        const c = cs[(parsed.nozzle ?? 1) - 1] ?? cs[0];
        if (c) await db.update(S.chargers).set({ reportedDeadAt: new Date() }).where(eq(S.chargers.id, c.id));
      }
    }
    if (!needsReview) await notificationProvider.send({ outletId: o.id, title: `New report: ${kind.label}`, body: 'A customer sent a report. Open your inbox to reply. Customer identities are never shown.' });
    if (kind.signal) await rankOutlet(o.id);
    const [{ n }] = (await db.execute(sql`select count(*)::int as n from ledger where account = ${'user:' + user!.id} and reason = 'report' and created_at > now() - interval '24 hours'`)).rows as any[];
    const pts = !needsReview && text.length >= 10 && n < 3 ? await award(user!.id, POINTS.report, 'report', id) : 0;
    return { ok: true, id, points: pts, signal: kind.signal, message: needsReview ? 'Thanks. A moderator will look at this before it reaches the dealer.' : kind.signal ? 'Thanks. This went to the dealer and was added as a signal that helps a person decide where to look. It is not an accusation.' : 'Thanks. This went to the dealer.' };
  },
});

// ---- bills ----
const qrc = async () => (await cookies()).get('qrs')?.value;
route('POST bills/extract', { auth: 'any', limit: ['bill', 15, 3600], run: async ({ body, user }) => { if (!(await flagOn('billUpload'))) throw new ApiError(503, 'Bill upload is switched off for now.'); const lat = Number(body.lat), lng = Number(body.lng); return extract(user!.id, body.file, await qrc(), Number.isFinite(lat) && Number.isFinite(lng) && body.lat !== '' && body.lat != null ? { lat, lng } : null); } });
route('POST bills/:id/confirm', { auth: 'any', limit: ['billc', 30, 3600], run: async ({ p, body, user }) => confirm(user!.id, p.id, body.fields ?? {}, await qrc()) });
route('GET bills', { auth: 'any', run: async ({ user }) => {
  const rows = await db.select({ b: S.bills, o: S.outlets }).from(S.bills).leftJoin(S.outlets, eq(S.outlets.id, S.bills.outletId)).where(and(eq(S.bills.userId, user!.id), sql`${S.bills.status} <> 'draft'`)).orderBy(desc(S.bills.createdAt)).limit(30);
  return { bills: rows.map(({ b, o }) => ({ id: b.id, status: b.status, reason: b.reason, outlet: o?.name ?? null, code: o?.code ?? null, amount: b.amount, dateTime: b.dateTime, createdAt: b.createdAt })) };
} });

// ---- rewards ----
route('GET passport', { auth: 'any', run: async ({ user }) => passport(user!.id) });
route('POST redeem', { auth: 'any', limit: ['redeem', 10, 3600], schema: z.object({ voucherId: z.string().max(30) }), run: async ({ body, user }) => redeem(user!.id, body.voucherId) });
route('GET redemptions', { auth: 'any', run: async ({ user }) => {
  const rows = await db.select({ r: S.redemptions, v: S.vouchers }).from(S.redemptions).innerJoin(S.vouchers, eq(S.vouchers.id, S.redemptions.voucherId)).where(eq(S.redemptions.userId, user!.id)).orderBy(desc(S.redemptions.createdAt));
  return { redemptions: rows.map(({ r, v }) => ({ id: r.id, code: r.code, cost: r.cost, brand: v.brand, title: v.title, at: r.createdAt, sample: true })) };
} });
