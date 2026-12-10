import { cookies } from 'next/headers';
import { eq, and, gt, isNull, desc } from 'drizzle-orm';
import { db } from '@/db';
import { sessions, users, otps, audit } from '@/db/schema';
import { token, sha256, uid, hmac, encrypt, normalizePhone } from './crypto';
import { otpProvider } from './providers';
import { env } from './env';
import { ApiError } from './api';

export type Role = 'customer' | 'dealer' | 'officer' | 'testcentre' | 'admin';
export type User = typeof users.$inferSelect;
const SESSION_DAYS = 14;

export async function createSession(userId: string) {
  const t = token();
  await db.insert(sessions).values({ tokenHash: sha256(t), userId, csrf: token(), expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5) });
  const c = await cookies();
  c.set('sid', t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 });
  return t;
}
export async function currentUser(): Promise<User | null> {
  const c = await cookies();
  const t = c.get('sid')?.value;
  if (!t) return null;
  const [row] = await db.select({ u: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(t)), gt(sessions.expiresAt, new Date()), isNull(users.deletedAt)));
  return row?.u ?? null;
}
export async function destroySession() {
  const c = await cookies();
  const t = c.get('sid')?.value;
  if (t) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(t)));
  c.delete('sid');
}

const OTP_TTL_MS = 5 * 60_000, MAX_ATTEMPTS = 5, RESEND_SEC = 30;
export async function sendOtp(rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new ApiError(400, 'Enter a valid 10-digit Indian mobile number.');
  const ph = hmac(phone);
  const [recent] = await db.select().from(otps).where(and(eq(otps.phoneHash, ph), gt(otps.createdAt, new Date(Date.now() - RESEND_SEC * 1000))));
  if (recent) throw new ApiError(429, `Please wait ${RESEND_SEC} seconds before asking for another code.`);
  const prov = otpProvider();
  const code = prov.generate();
  await db.insert(otps).values({ id: uid('otp_'), phoneHash: ph, codeHash: hmac(`${ph}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL_MS) });
  const r = await prov.deliver(phone, code);
  return { sent: true, resendIn: RESEND_SEC, ttlMin: 5, provider: prov.name, demoCode: env.demo && prov.name === 'mock' ? r.demoCode : undefined };
}
/** verifies the code; returns the phone-linked user (created if new, pending consent) */
export async function verifyOtp(rawPhone: string, code: string, consent?: { version: string; adult: boolean }) {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new ApiError(400, 'Enter a valid 10-digit Indian mobile number.');
  const ph = hmac(phone);
  const [o] = await db.select().from(otps).where(and(eq(otps.phoneHash, ph), eq(otps.consumed, false), gt(otps.expiresAt, new Date()))).orderBy(desc(otps.createdAt)).limit(1);
  if (!o) throw new ApiError(400, 'That code has expired. Ask for a new one.');
  if (o.attempts >= MAX_ATTEMPTS) throw new ApiError(429, 'Too many wrong attempts. Ask for a new code.');
  if (o.codeHash !== hmac(`${ph}:${code}`)) {
    await db.update(otps).set({ attempts: o.attempts + 1 }).where(eq(otps.id, o.id));
    throw new ApiError(400, `That code is not right. ${MAX_ATTEMPTS - o.attempts - 1} tries left.`);
  }
  let [u] = await db.select().from(users).where(and(eq(users.phoneHash, ph), isNull(users.deletedAt)));
  let isNew = false;
  if (!u) {
    if (!consent || !consent.adult) throw new ApiError(400, 'Please read and accept the consent notice and confirm you are 18 or older.');
    isNew = true;
    u = (await db.insert(users).values({ id: uid('u_'), role: 'customer', phoneHash: ph, phoneEnc: encrypt(phone), consentVersion: consent.version, consentAt: new Date(), adult: true }).returning())[0];
  }
  await db.update(otps).set({ consumed: true }).where(eq(otps.id, o.id));
  await db.insert(audit).values({ id: uid('a_'), actor: u.id, action: isNew ? 'signup' : 'login' });
  return { user: u, isNew };
}
export async function needUser(roles?: Role[]) {
  const u = await currentUser();
  if (!u) throw new ApiError(401, 'Please sign in first.');
  if (roles && !roles.includes(u.role as Role) && u.role !== 'admin') throw new ApiError(403, 'Your role cannot do this.');
  return u;
}
