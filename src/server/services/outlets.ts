import { and, eq, inArray, desc, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { proofFor } from './proof';
import { STALE_AMENITY_H, STALE_PRICE_H, isStale, ago } from '@/lib/dates';
import { claimLabel, type Level } from '@/lib/claims';
import { geocoder } from '../providers';
import { LIVE_AMENITIES } from '@/lib/constants';

export function openNow(o: { open24: boolean | null; opensAt: string | null; closesAt: string | null; outOfService: boolean | null }, now = new Date()) {
  if (o.outOfService) return false;
  if (o.open24) return true;
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const m = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const [oh, om] = (o.opensAt ?? '06:00').split(':').map(Number); const [ch, cm] = (o.closesAt ?? '22:00').split(':').map(Number);
  return m >= oh * 60 + om && m <= ch * 60 + cm;
}
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, d2r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * d2r, dLng = (b.lng - a.lng) * d2r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * d2r) * Math.cos(b.lat * d2r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
/** distance from point to segment a→b (km) plus fraction along the segment */
export function segDist(p: { lat: number; lng: number }, a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const kx = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180) * 111.32, ky = 110.57;
  const px = (p.lng - a.lng) * kx, py = (p.lat - a.lat) * ky, bx = (b.lng - a.lng) * kx, by = (b.lat - a.lat) * ky;
  const L2 = bx * bx + by * by || 1;
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / L2));
  return { dist: Math.hypot(px - t * bx, py - t * by), t };
}

export interface AmenityView { key: string; status: string; source: string; confirmedAt: string | null; ago: string; stale: boolean; disputed: boolean; live: boolean }
export function amenityView(a: typeof S.amenities.$inferSelect): AmenityView {
  const expired = a.expiresAt && a.expiresAt.getTime() < Date.now();
  const stale = LIVE_AMENITIES.includes(a.key) && (isStale(a.confirmedAt, STALE_AMENITY_H) || !!expired);
  const status = a.declared === 'no' && a.source === 'declared' ? 'not_available' : a.status;
  return { key: a.key, status, source: a.source, confirmedAt: a.confirmedAt?.toISOString() ?? null, ago: a.confirmedAt ? ago(a.confirmedAt) : 'never', stale, disputed: !!a.disputed, live: status === 'working' && !stale && !a.disputed };
}

export async function loadAll() {
  const [os, ps, ams, chs, ofs] = await Promise.all([
    db.select().from(S.outlets).where(eq(S.outlets.hidden, false)), db.select().from(S.prices), db.select().from(S.amenities), db.select().from(S.chargers), db.select().from(S.offers).where(eq(S.offers.active, true)),
  ]);
  return { os, ps, ams, chs, ofs };
}

export interface ListQuery { fuel?: string; minLevel?: number; open?: boolean; amenities?: string[]; sort?: string; lat?: number; lng?: number; city?: string; q?: string; from?: string; to?: string; limit?: number; corridor?: string }
export async function listOutlets(q: ListQuery) {
  const { os, ps, ams, chs } = await loadAll();
  const proofs = await proofFor(os.map((o) => o.id));
  let origin = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : null;
  let originLabel: string | null = null, resolveNote: string | null = null;
  if (!origin && q.city) { const g = await geocoder.geocode(q.city); if (g) { origin = g; originLabel = g.label; } else resolveNote = `Could not find "${q.city}". Try a city name or a 6-digit PIN.`; }
  let route: { a: { lat: number; lng: number }; b: { lat: number; lng: number } } | null = null;
  if (q.from && q.to) {
    const a = await geocoder.geocode(q.from), b = await geocoder.geocode(q.to);
    if (a && b) { route = { a, b }; origin = a; originLabel = q.from; } else resolveNote = 'Could not place one end of the route. Try a city name.';
  }
  let rows = os.map((o) => {
    const p = proofs.get(o.id)!;
    const am = ams.filter((a) => a.outletId === o.id).map(amenityView);
    const chargers = chs.filter((c) => c.outletId === o.id);
    const evOk = chargers.some((c) => !c.fault && !c.reportedDeadAt && c.declaredAvailable);
    const evAm: AmenityView = { key: 'ev', status: evOk ? 'working' : chargers.length ? 'not_working' : 'not_available', source: 'declared', confirmedAt: null, ago: '', stale: false, disputed: chargers.some((c) => c.reportedDeadAt), live: evOk && !chargers.some((c) => c.reportedDeadAt) };
    const h24: AmenityView = { key: 'h24', status: o.open24 ? 'working' : 'not_available', source: 'declared', confirmedAt: null, ago: '', stale: false, disputed: false, live: !!o.open24 };
    const prices = Object.fromEntries(ps.filter((x) => x.outletId === o.id).map((x) => [x.fuel, { price: x.price, asOf: x.asOf.toISOString(), ago: ago(x.asOf), stale: isStale(x.asOf, STALE_PRICE_H) }]));
    const conf = am.map((a) => a.confirmedAt).filter(Boolean).sort().pop() ?? null;
    const d = origin ? km(origin, o) : null;
    const rs = route ? segDist(o, route.a, route.b) : null;
    return { code: o.code, name: o.name, address: o.address, city: o.city, pin: o.pin, lat: o.lat, lng: o.lng, corridor: o.corridor, fuels: o.fuels, open: openNow(o), outOfService: !!o.outOfService,
      level: p.level, levelLabel: p.label, levelDate: p.date, sentence: p.sentence, prices, amenities: [...am, evAm, h24], lastConfirmedAgo: conf ? ago(conf) : null, distanceKm: d != null ? Math.round(d * 10) / 10 : null, routeOffKm: rs ? Math.round(rs.dist * 10) / 10 : null, routeT: rs?.t ?? null, womenRun: am.find((a) => a.key === 'women_run')?.status === 'working' };
  });
  const text = q.q?.trim().toLowerCase();
  if (text) rows = rows.filter((r) => `${r.name} ${r.address} ${r.city} ${r.code} ${r.pin}`.toLowerCase().includes(text));
  if (q.corridor) rows = rows.filter((r) => r.corridor === q.corridor);
  if (q.fuel) rows = rows.filter((r) => (r.fuels as string[]).includes(q.fuel!));
  if (q.minLevel) rows = rows.filter((r) => r.level >= q.minLevel!);
  if (q.open) rows = rows.filter((r) => r.open);
  for (const a of q.amenities ?? []) rows = rows.filter((r) => r.amenities.find((x) => x.key === a)?.live);
  if (route) rows = rows.filter((r) => r.routeOffKm! <= 30);
  const sort = q.sort ?? (origin ? 'distance' : 'proof');
  const price = (r: any) => r.prices[q.fuel ?? 'petrol']?.price ?? 1e9;
  rows.sort((a, b) => sort === 'price' ? price(a) - price(b) : sort === 'proof' ? b.level - a.level || (a.distanceKm ?? 0) - (b.distanceKm ?? 0) : route && sort === 'distance' ? a.routeT! - b.routeT! : (a.distanceKm ?? 9e9) - (b.distanceKm ?? 9e9));
  const total = rows.length;
  return { total, origin, originLabel, note: resolveNote, route: !!route, asOf: new Date().toISOString(), outlets: rows.slice(0, q.limit ?? 100) };
}

export async function outletProfile(code: string) {
  const [o] = await db.select().from(S.outlets).where(eq(S.outlets.code, code));
  if (!o || o.hidden) return null;
  const [proof] = [...(await proofFor([o.id])).values()];
  const [ps, ams, chs, pp, ofs, reps, votes, tg] = await Promise.all([
    db.select().from(S.prices).where(eq(S.prices.outletId, o.id)), db.select().from(S.amenities).where(eq(S.amenities.outletId, o.id)), db.select().from(S.chargers).where(eq(S.chargers.outletId, o.id)),
    db.select().from(S.peoplePlanet).where(eq(S.peoplePlanet.outletId, o.id)), db.select().from(S.offers).where(and(eq(S.offers.outletId, o.id), eq(S.offers.active, true))),
    db.select({ kind: S.reports.kind, createdAt: S.reports.createdAt }).from(S.reports).where(eq(S.reports.outletId, o.id)).orderBy(desc(S.reports.createdAt)).limit(30),
    db.select().from(S.amenityVotes).where(eq(S.amenityVotes.outletId, o.id)).orderBy(desc(S.amenityVotes.createdAt)).limit(20),
    db.select().from(S.statusToggles).where(eq(S.statusToggles.outletId, o.id)),
  ]);
  const confirmations = votes.slice(0, 8).map((v) => ({ key: v.key, yes: v.yes, ago: ago(v.createdAt) })); // no identities
  return {
    outlet: { code: o.code, name: o.name, address: o.address, city: o.city, pin: o.pin, lat: o.lat, lng: o.lng, corridor: o.corridor, fuels: o.fuels, open: openNow(o), open24: o.open24, opensAt: o.opensAt, closesAt: o.closesAt, outOfService: !!o.outOfService, outOfServiceSince: o.oosAt, sample: true },
    proof: { level: proof.level, label: proof.label, date: proof.date, nozzles: proof.nozzles.map((n) => ({ number: n.number, fuel: n.fuel, level: n.level, label: n.levelLabel, date: n.date, sentence: n.sentence })) },
    prices: ps.map((p) => ({ fuel: p.fuel, price: p.price, asOf: p.asOf.toISOString(), ago: ago(p.asOf), stale: isStale(p.asOf, STALE_PRICE_H), source: 'Sample price' })),
    availability: tg.filter((t) => t.key.startsWith('fuel:')).map((t) => ({ fuel: t.key.slice(5), value: t.value, expired: !!t.expiresAt && t.expiresAt.getTime() < Date.now() })),
    chargers: chs.map((c) => ({ id: c.id, label: c.label, kw: c.kw, tariff: c.tariff, status: c.reportedDeadAt ? 'reported_dead' : c.fault ? 'fault' : c.declaredAvailable ? 'available' : 'in_use', dealerSays: c.declaredAvailable ? 'available' : 'in use', reportedAgo: c.reportedDeadAt ? ago(c.reportedDeadAt) : null })),
    amenities: ams.map(amenityView),
    people: pp.map((p) => ({ key: p.key, value: p.value, tier: p.tier })),
    community: { confirmations, reports30d: reps.length, openReports: reps.filter((r) => Date.now() - r.createdAt.getTime() < 7 * 864e5).length },
    offers: ofs.map((f) => ({ id: f.id, title: f.title, detail: f.detail, validTo: f.validTo, sample: true })),
    asOf: new Date().toISOString(),
  };
}
