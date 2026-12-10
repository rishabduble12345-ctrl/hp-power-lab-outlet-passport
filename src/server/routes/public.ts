import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { route, ApiError, flagOn } from '../api';
import { listOutlets, outletProfile } from '../services/outlets';
import { geocoder, storage, llm, otpProvider, priceProvider, voucherProvider, notificationProvider } from '../providers';
import { env } from '../env';
import { ask } from '../services/assistant';
import { qrCookie } from '../services/bills';
import { AMENITIES } from '@/lib/constants';
import { cookies } from 'next/headers';

const num = (v: string | null) => (v == null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
route('GET config', async () => {
  const [f] = await db.select().from(S.settings).where(eq(S.settings.key, 'flags'));
  return { flags: f?.value ?? {}, demoMode: env.demo, banner: 'Concept environment: sample outlets, sample data, no real SMS or payments', adapters: { otp: otpProvider().name, sms: env.smsProvider, llm: llm.enabled ? `anthropic:${llm.model}` : 'scripted', voucher: voucherProvider.name, price: priceProvider.name, storage: storage.name, geocoder: geocoder.name, notifications: notificationProvider.name } };
});
route('GET outlets', async ({ q }) => listOutlets({
  fuel: q.get('fuel') || undefined, minLevel: num(q.get('minLevel')), open: q.get('open') === '1', amenities: (q.get('amenities') ?? '').split(',').filter((a) => AMENITIES.some((x) => x.key === a)),
  sort: q.get('sort') || undefined, lat: num(q.get('lat')), lng: num(q.get('lng')), city: q.get('city') || undefined, q: q.get('q') || undefined, from: q.get('from') || undefined, to: q.get('to') || undefined, corridor: q.get('corridor') || undefined,
}));
route('GET outlets/:code', async ({ p }) => { const o = await outletProfile(p.code.toUpperCase()); if (!o) throw new ApiError(404, 'We could not find that outlet.'); return o; });
route('GET geocode', async ({ q }) => { const g = await geocoder.geocode(q.get('q') ?? ''); if (!g) throw new ApiError(404, 'We could not place that. Try a city name or 6-digit PIN.'); return g; });
route('POST qr/session', { schema: z.object({ code: z.string().max(20) }), run: async ({ body }) => {
  const o = await outletProfile(body.code.toUpperCase()); if (!o) throw new ApiError(404, 'Unknown outlet');
  (await cookies()).set('qrs', qrCookie(o.outlet.code), { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 3 * 3600, secure: process.env.NODE_ENV === 'production' });
  return { ok: true };
} });
route('GET vouchers', async () => {
  const vs = await db.select().from(S.vouchers).orderBy(S.vouchers.cost);
  return { vouchers: vs.filter((v) => v.active).map((v) => ({ id: v.id, brand: v.brand, title: v.title, cost: v.cost, inStock: v.stock > 0, sample: true })), note: 'Sample rewards. Points have no cash value.' };
});
route('POST assistant', {
  schema: z.object({ messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(800) })).min(1).max(20), outlet: z.string().max(20).nullish(), city: z.string().max(40).nullish(), lat: z.number().optional(), lng: z.number().optional(), lang: z.enum(['en', 'hi']).default('en') }),
  limit: ['ask', 40, 3600],
  run: async ({ body, user }) => { if (!(await flagOn('assistant'))) throw new ApiError(503, 'The assistant is switched off for now.'); return ask(body.messages, { user, outlet: body.outlet?.toUpperCase() ?? null, city: body.city ?? null, lat: body.lat, lng: body.lng, lang: body.lang }); },
});
route('GET files/:id', { auth: 'any', run: async ({ p, user }) => {
  const [f] = await db.select().from(S.files).where(eq(S.files.id, p.id)); if (!f) throw new ApiError(404, 'Not found');
  const [b] = await db.select({ u: S.bills.userId }).from(S.bills).where(eq(S.bills.fileId, p.id));
  const [r] = await db.select({ u: S.reports.userId }).from(S.reports).where(eq(S.reports.fileId, p.id));
  const [c] = await db.select({ u: S.certificates.uploadedBy }).from(S.certificates).where(eq(S.certificates.fileId, p.id));
  const owner = b?.u ?? r?.u ?? c?.u;
  if (owner !== user!.id && !['admin', 'officer'].includes(user!.role)) throw new ApiError(403, 'Not yours');
  return new Response(new Uint8Array(f.data), { headers: { 'content-type': f.mime, 'cache-control': 'private, max-age=60', 'x-content-type-options': 'nosniff' } });
} });
void desc;
