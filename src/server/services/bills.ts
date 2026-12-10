import { and, eq, gte, ne, desc, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { uid, sha256, hmac } from '../crypto';
import { cleanImage, perceptualHash } from '../imaging';
import { storage } from '../providers';
import { readBill } from './billreader';
import { checkMath, checkRate, checkDate, findDuplicate, lowConfidence, type BillFields, type Check } from '@/lib/billchecks';
import { ApiError } from '../api';
import { award, billPointsThisMonth } from './rewards';
import { POINTS } from '@/lib/ledger';
import { proofFor } from './proof';
import { claimSentence } from '@/lib/claims';
import { todayIST } from '@/lib/dates';
import { notificationProvider } from '../providers';

const MAX = 6 * 1024 * 1024;
async function resolveOutlet(code: string | null) {
  if (!code) return null;
  const c = code.trim();
  const all = await db.select().from(S.outlets);
  return all.find((o) => o.code.toLowerCase() === c.toLowerCase()) ?? all.find((o) => o.name.toLowerCase() === c.toLowerCase()) ?? null;
}
export function qrSessionOk(cookieVal: string | undefined, outletCode: string | null): boolean {
  if (!cookieVal || !outletCode) return false;
  const [code, ts, sig] = cookieVal.split('|');
  return code === outletCode && sig === hmac(`${code}|${ts}`) && Date.now() - Number(ts) < 3 * 3600_000;
}
export const qrCookie = (code: string) => { const ts = Date.now(); return `${code}|${ts}|${hmac(`${code}|${ts}`)}`; };

async function runChecks(fields: BillFields, outletId: string | null, imageHash: string, qrOk: boolean, selfId?: string, phash?: string | null, geo?: { ok: boolean; km: number } | null) {
  const checks: Check[] = [];
  const o = outletId ? (await db.select().from(S.outlets).where(eq(S.outlets.id, outletId)))[0] : null;
  checks.push({ key: 'outlet', ok: !!o, label: 'Outlet recognised', detail: o ? `${o.name} (${o.code})` : 'Could not match the outlet on the bill' });
  checks.push(checkDate(fields));
  checks.push(checkMath(fields));
  let published: number | null = null;
  if (o && fields.product) {
    const [p] = await db.select().from(S.prices).where(and(eq(S.prices.outletId, o.id), eq(S.prices.fuel, fields.product.toLowerCase())));
    published = p?.price ?? null;
  }
  checks.push(checkRate(fields, published));
  const prior = (await db.select().from(S.bills).where(and(eq(S.bills.status, 'accepted'), selfId ? ne(S.bills.id, selfId) : sql`true`))) as any[];
  const dup = o ? findDuplicate({ ...fields, outletId: o.id, imageHash, phash }, prior) : prior.find((p) => p.imageHash === imageHash) ?? null;
  checks.push({ key: 'dup', ok: !dup, label: 'Not a duplicate', detail: dup ? 'This bill (same image, a look-alike photo of it, or same bill number at this outlet) is already saved' : 'No matching bill found' });
  if (geo) checks.push({ key: 'geo', ok: geo.ok, label: 'At the outlet', detail: geo.ok ? `Your phone location is ${geo.km.toFixed(2)} km from the outlet` : `Your phone location is ${geo.km.toFixed(1)} km from the outlet. Location is optional: upload again from the forecourt, or without sharing location` });
  checks.push({ key: 'qr', ok: qrOk, label: 'Scanned at the pump', detail: qrOk ? 'You scanned this outlet QR in the last 3 hours' : 'No pump QR scan found. This is optional and does not block your bill' });
  return { checks, outlet: o };
}

export async function extract(userId: string, file: File, qrCookieVal?: string, where?: { lat: number; lng: number } | null) {
  if (!(file instanceof File) || !file.size) throw new ApiError(400, 'Choose a bill photo to upload.');
  if (file.size > MAX) throw new ApiError(400, 'That photo is larger than 6 MB. Please use a smaller one.');
  const clean = cleanImage(Buffer.from(await file.arrayBuffer()));
  if (!clean) throw new ApiError(400, 'Please upload a JPEG or PNG photo of the bill.');
  const [recent] = (await db.execute(sql`select count(*)::int as n from bills where user_id = ${userId} and created_at > now() - interval '24 hours'`)).rows as any[];
  const hash = sha256(clean.buf); const phash = await perceptualHash(clean.buf);
  const outlets = (await db.select({ code: S.outlets.code }).from(S.outlets)).map((o) => o.code);
  const read = await readBill(clean.buf, clean.mime, clean.marker, outlets);
  const fileId = await storage.put(clean.buf, clean.mime, 90);
  const { logRun } = await import('./agents'); await logRun('bill_reader', 'customer', read.reader, `bill photo ${Math.round(file.size / 1024)} KB`, JSON.stringify({ fields: read.fields, confidence: read.confidence }), [], Date.now() - 1000);
  const o = await resolveOutlet(read.fields.outletCode);
  const qrOk = qrSessionOk(qrCookieVal, o?.code ?? null);
  const geo = geofence(o, where);
  const { checks } = await runChecks(read.fields, o?.id ?? null, hash, qrOk, undefined, phash, geo);
  const id = uid('b_');
  await db.insert(S.bills).values({ id, userId, outletId: o?.id ?? null, status: 'draft', imageHash: hash, phash, fileId, fields: read.fields as any, confidence: read.confidence, checks, billNo: read.fields.billNo, dateTime: read.fields.dateTime, amount: read.fields.amount, reader: read.reader, flagged: recent.n >= 8 });
  return { id, fields: read.fields, confidence: read.confidence, lowFields: lowConfidence(read.confidence), checks, reader: read.reader, note: read.note ?? null, outlet: o ? { code: o.code, name: o.name } : null };
}

export const billFieldsSchema = {
  parse(b: any): BillFields {
    const n = (v: any) => (v === '' || v == null ? null : Number(v));
    const s = (v: any) => (v == null || String(v).trim() === '' ? null : String(v).trim());
    return { outletCode: s(b.outletCode), dateTime: s(b.dateTime), product: s(b.product), litres: n(b.litres), rate: n(b.rate), amount: n(b.amount), pump: n(b.pump), billNo: s(b.billNo) };
  },
};

export async function confirm(userId: string, id: string, input: any, qrCookieVal?: string) {
  const [bill] = await db.select().from(S.bills).where(and(eq(S.bills.id, id), eq(S.bills.userId, userId)));
  if (!bill) throw new ApiError(404, 'Bill not found.');
  if (bill.status !== 'draft') throw new ApiError(409, 'This bill has already been handled.');
  const fields = billFieldsSchema.parse(input);
  for (const k of ['litres', 'rate', 'amount', 'pump'] as const) if (fields[k] != null && !Number.isFinite(fields[k]!)) throw new ApiError(400, `${k} must be a number.`);
  const o = await resolveOutlet(fields.outletCode);
  const qrOk = qrSessionOk(qrCookieVal, o?.code ?? null);
  const geo = (bill.checks as any[]).find((c) => c.key === 'geo');
  const { checks } = await runChecks(fields, o?.id ?? null, bill.imageHash, qrOk, bill.id, bill.phash, geo ? { ok: !!geo.ok, km: Number(/([\d.]+) km/.exec(geo.detail)?.[1] ?? 0) } : null);
  const failed = checks.filter((c) => !c.ok && c.key !== 'qr' && c.key !== 'geo');
  const reject = async (reason: string, flagged = false) => {
    await db.update(S.bills).set({ status: 'rejected', reason, fields: fields as any, checks, outletId: o?.id ?? null, billNo: fields.billNo, dateTime: fields.dateTime, amount: fields.amount, flagged: flagged || bill.flagged }).where(eq(S.bills.id, id));
    return { status: 'rejected' as const, reason, checks, reportHint: checks.find((c) => c.key === 'rate' && !c.ok) ? { kind: 'price_mismatch', outlet: o?.code } : null };
  };
  if (bill.flagged) return reject('You have uploaded many bills in the last 24 hours. Please try again tomorrow.', true);
  const dup = failed.find((c) => c.key === 'dup');
  if (dup) return reject('This bill is already saved, so it cannot earn points again. Each bill counts once.', true);
  if (failed.length) return reject(failed.map((c) => c.detail).join('. ') + '.');
  const date = fields.dateTime!.slice(0, 10);
  const [again] = await db.select({ id: S.stamps.id }).from(S.stamps).where(and(eq(S.stamps.userId, userId), eq(S.stamps.outletId, o!.id), eq(S.stamps.date, date)));
  const month = await billPointsThisMonth(userId);
  let points = 0, pointsNote = '';
  if (again) pointsNote = 'Bill saved. You already earned points at this outlet for that day (1 per outlet per day).';
  else if (month + POINTS.bill > POINTS.billMonthlyCap) pointsNote = `Bill saved. You have reached this month's bill points limit (${POINTS.billMonthlyCap}).`;
  else points = POINTS.bill;
  await db.update(S.bills).set({ status: 'accepted', fields: fields as any, checks, outletId: o!.id, billNo: fields.billNo, dateTime: fields.dateTime, amount: fields.amount }).where(eq(S.bills.id, id));
  if (!again) await db.insert(S.stamps).values({ id: uid('s_'), userId, outletId: o!.id, date }).onConflictDoNothing();
  if (points) await award(userId, points, 'bill', id);
  const [p] = [...(await proofFor([o!.id])).values()];
  const nz = p.nozzles.find((n) => n.number === fields.pump) ?? null;
  const proofLine = nz ? claimSentence(nz.number, nz.level, nz.date) : p.sentence;
  await notificationProvider.send({ userId, title: 'Bill saved', body: `${o!.name}: ${proofLine}.` });
  return { status: 'accepted' as const, points, pointsNote, message: `Bill saved. ${nz ? `Pump ${nz.number} was last ${nz.level === 0 ? 'recorded' : 'checked'} ${nz.date ? new Date(nz.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'on an unknown date'} (${nz.levelLabel.toLowerCase()})` : proofLine}.`, outlet: { code: o!.code, name: o!.name }, stamp: { date, outlet: o!.name }, checks };
}
export const GEOFENCE_KM = 0.5;
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** Optional proof of presence: only evaluated when the phone shared its location. Never blocks a bill. */
export function geofence(o: { lat: number; lng: number } | null, where?: { lat: number; lng: number } | null) {
  if (!o || !where || !Number.isFinite(where.lat) || !Number.isFinite(where.lng)) return null;
  const km = distanceKm(o, where); return { ok: km <= GEOFENCE_KM, km };
}
export async function purgeOldFiles() {
  await db.execute(sql`delete from files where purge_at < now()`);
}
