/** External-service adapters. Each has a working mock and a slot for the real service via env vars. */
import crypto from 'crypto';
import { env } from './env';
import { sha256 } from './crypto';

// ---- OTP ----
export interface OtpProvider { name: string; generate(): string; deliver(phone: string, code: string): Promise<{ demoCode?: string }>; }
const mockOtp: OtpProvider = {
  name: 'mock',
  generate: () => (env.demo ? '123456' : String(crypto.randomInt(100000, 999999))),
  // No SMS is sent in the mock: the code is handed back so the UI can show the "Demo" chip.
  deliver: async (_p, code) => ({ demoCode: code }),
};
const msg91Otp: OtpProvider = {
  name: 'msg91', generate: () => String(crypto.randomInt(100000, 999999)),
  async deliver(phone, code) {
    const r = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST', headers: { authkey: process.env.MSG91_AUTH_KEY ?? '', 'content-type': 'application/json' },
      body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, recipients: [{ mobiles: '91' + phone, otp: code }] }),
    });
    if (!r.ok) throw new Error('SMS provider error');
    return {};
  },
};
const twilioOtp: OtpProvider = {
  name: 'twilio', generate: () => String(crypto.randomInt(100000, 999999)),
  async deliver(phone, code) {
    const sid = process.env.TWILIO_ACCOUNT_SID ?? '';
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: '+91' + phone, From: process.env.TWILIO_FROM ?? '', Body: `Your HP Power Lab code is ${code}. Valid 5 minutes.` }),
    });
    if (!r.ok) throw new Error('SMS provider error');
    return {};
  },
};
export const otpProvider = (): OtpProvider => (env.smsProvider === 'msg91' ? msg91Otp : env.smsProvider === 'twilio' ? twilioOtp : mockOtp);

// ---- Voucher ---- (sample rewards; swap for a real issuer via VOUCHER_PROVIDER_URL)
export interface VoucherProvider { name: string; issue(brand: string): Promise<{ code: string; sample: boolean }>; }
export const voucherProvider: VoucherProvider = {
  name: process.env.VOUCHER_PROVIDER_URL ? 'http' : 'mock',
  async issue(brand) {
    if (process.env.VOUCHER_PROVIDER_URL) {
      const r = await fetch(process.env.VOUCHER_PROVIDER_URL, { method: 'POST', headers: { authorization: `Bearer ${process.env.VOUCHER_PROVIDER_KEY ?? ''}`, 'content-type': 'application/json' }, body: JSON.stringify({ brand }) });
      const j = await r.json();
      return { code: j.code, sample: false };
    }
    return { code: 'SAMPLE-' + crypto.randomBytes(4).toString('hex').toUpperCase(), sample: true };
  },
};

// ---- Price ---- (plausible per-city sample prices, flagged with an "as of" time)
const BASE: Record<string, Record<string, number>> = {
  Kolkata: { petrol: 105.41, diesel: 92.02, cng: 89.5 }, 'Delhi NCR': { petrol: 94.77, diesel: 87.67, cng: 76.59 }, Bengaluru: { petrol: 102.92, diesel: 88.99, cng: 91.0 }, Highway: { petrol: 100.5, diesel: 90.1, cng: 88.0 },
};
export interface PriceProvider { name: string; price(city: string, fuel: string, seed: number): { price: number; asOf: Date }; }
export const priceProvider: PriceProvider = {
  name: 'mock',
  price(city, fuel, seed) {
    const b = (BASE[city] ?? BASE.Highway)[fuel] ?? (fuel === 'ev' ? 18 : 90);
    const jitter = fuel === 'ev' ? ((seed % 5) - 2) * 0.5 : ((seed % 7) - 3) * 0.06;
    const asOf = new Date(); asOf.setUTCHours(0, 30, 0, 0);
    return { price: Math.round((b + jitter) * 100) / 100, asOf };
  },
};

// ---- Notification ---- (in-app inbox)
import { db } from '@/db';
import { notifications } from '@/db/schema';
import { uid } from './crypto';
export const notificationProvider = {
  name: 'in-app',
  async send(n: { userId?: string | null; outletId?: string | null; title: string; body: string }) {
    await db.insert(notifications).values({ id: uid('n_'), userId: n.userId ?? null, outletId: n.outletId ?? null, title: n.title, body: n.body });
  },
};

// ---- Geocoder ---- (offline PIN/city table; real: NOMINATIM_URL)
export const CITIES: Record<string, { lat: number; lng: number }> = {
  kolkata: { lat: 22.5726, lng: 88.3639 }, delhi: { lat: 28.6139, lng: 77.209 }, 'delhi ncr': { lat: 28.6139, lng: 77.209 }, gurugram: { lat: 28.4595, lng: 77.0266 }, noida: { lat: 28.5355, lng: 77.391 },
  bengaluru: { lat: 12.9716, lng: 77.5946 }, bangalore: { lat: 12.9716, lng: 77.5946 }, siliguri: { lat: 26.7271, lng: 88.3953 }, durgapur: { lat: 23.5204, lng: 87.3119 }, jaipur: { lat: 26.9124, lng: 75.7873 },
};
const PIN_PREFIX: Record<string, string> = { '700': 'kolkata', '110': 'delhi', '122': 'gurugram', '201': 'noida', '560': 'bengaluru', '734': 'siliguri', '713': 'durgapur' };
export const geocoder = {
  name: 'mock',
  async geocode(q: string): Promise<{ lat: number; lng: number; label: string } | null> {
    const s = q.trim().toLowerCase();
    if (/^\d{6}$/.test(s)) { const c = PIN_PREFIX[s.slice(0, 3)]; return c ? { ...CITIES[c], label: `PIN ${s} (${c})` } : null; }
    const c = CITIES[s]; return c ? { ...c, label: q.trim() } : null;
  },
};

// ---- Storage ---- (database-backed; real: S3-compatible via STORAGE_URL)
import { files } from '@/db/schema';
import { eq } from 'drizzle-orm';
export const storage = {
  name: 'db',
  async put(data: Buffer, mime: string, days = 90) {
    const id = uid('f_');
    await db.insert(files).values({ id, mime, data, purgeAt: new Date(Date.now() + days * 864e5) });
    return id;
  },
  async get(id: string) { const [f] = await db.select().from(files).where(eq(files.id, id)); return f ?? null; },
};
export const imageHash = (b: Buffer) => sha256(b);

// ---- LLM ----
export const llm = { get enabled() { return !!env.anthropicKey; }, get model() { return env.anthropicModel; } };
