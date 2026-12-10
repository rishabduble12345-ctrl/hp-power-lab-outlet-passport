import { z } from 'zod';
import { eq, and, isNull } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { route, ApiError } from '../api';
import { sendOtp, verifyOtp, createSession, destroySession, currentUser } from '../auth';
import { verifyPassword, decrypt, maskPhone, uid } from '../crypto';
import { CONSENT_VERSION, env } from '../env';
import { award, balance } from '../services/rewards';
import { POINTS } from '@/lib/ledger';

export const CONSENT_TEXT = {
  version: CONSENT_VERSION,
  title: 'Before you continue',
  points: [
    'We store your phone number encrypted, plus a one-way hash used to find your account. We never show it to dealers.',
    'We use your bills, stamps and reports to give you points, show proof at pumps, and spot duplicate bills.',
    'We do not collect government IDs, bank or card numbers. Bill photos are deleted after 90 days and location data stays in your browser.',
    'You can download all your data or delete your account at any time from Account. Points have no cash value and end with the account.',
    'You are choosing to share this under the Digital Personal Data Protection Act, 2023. You can withdraw consent whenever you like.',
  ],
};
const publicUser = (u: any) => u && { id: u.id, role: u.role, name: u.name, email: u.role === 'customer' ? undefined : u.email, city: u.city, outletId: u.outletId, dealerRole: u.dealerRole, lang: u.lang, demo: !!u.isDemo };

route('GET me', async ({ user }) => ({ user: publicUser(user), demoMode: env.demo }));
route('GET consent', async () => CONSENT_TEXT);
route('POST auth/otp/send', { schema: z.object({ phone: z.string().min(8).max(16) }), limit: ['otp', 8, 3600], run: async ({ body }) => sendOtp(body.phone) });
route('POST auth/otp/verify', {
  schema: z.object({ phone: z.string().min(8).max(16), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'), consent: z.object({ version: z.string(), adult: z.boolean() }).optional() }),
  limit: ['otpv', 20, 3600],
  run: async ({ body }) => {
    if (body.consent && body.consent.version !== CONSENT_VERSION) throw new ApiError(400, 'The consent notice changed. Please reload and read it again.');
    const { user, isNew } = await verifyOtp(body.phone, body.code, body.consent);
    if (isNew) await award(user.id, POINTS.signup, 'signup');
    await createSession(user.id);
    return { user: publicUser(user), isNew, bonus: isNew ? POINTS.signup : 0 };
  },
});
route('POST auth/staff', {
  schema: z.object({ email: z.string().email(), password: z.string().min(1) }), limit: ['staff', 10, 900],
  run: async ({ body }) => {
    const [u] = await db.select().from(S.users).where(and(eq(S.users.email, body.email.toLowerCase()), isNull(S.users.deletedAt)));
    if (!u?.passwordHash || !verifyPassword(body.password, u.passwordHash)) throw new ApiError(401, 'Email or password is not right.');
    await createSession(u.id);
    return { user: publicUser(u) };
  },
});
route('POST auth/demo', {
  schema: z.object({ role: z.enum(['customer', 'dealer', 'officer', 'officer_kol', 'testcentre', 'admin']) }), limit: ['demo', 30, 3600],
  run: async ({ body }) => {
    if (!env.demo) throw new ApiError(403, 'Demo access is switched off.');
    const [u] = await db.select().from(S.users).where(eq(S.users.id, `u_demo_${body.role}`));
    if (!u) throw new ApiError(404, 'Demo account missing');
    await createSession(u.id);
    return { user: publicUser(u) };
  },
});
route('POST auth/logout', async () => { await destroySession(); return { ok: true }; });
route('POST me/lang', { auth: 'any', schema: z.object({ lang: z.enum(['en', 'hi']) }), run: async ({ user, body }) => { await db.update(S.users).set({ lang: body.lang }).where(eq(S.users.id, user!.id)); return { ok: true }; } });

route('GET account', { auth: 'any', run: async ({ user }) => ({ user: publicUser(user), phone: user!.phoneEnc ? maskPhone(decrypt(user!.phoneEnc)) : null, consentVersion: user!.consentVersion, consentAt: user!.consentAt, ...(await balance(user!.id)) }) });
route('GET account/export', {
  auth: 'any', run: async ({ user }) => {
    const id = user!.id;
    const [bills, ledger, stamps, reports, reds, votes, notes] = await Promise.all([
      db.select().from(S.bills).where(eq(S.bills.userId, id)), db.select().from(S.ledger).where(eq(S.ledger.account, `user:${id}`)), db.select().from(S.stamps).where(eq(S.stamps.userId, id)),
      db.select().from(S.reports).where(eq(S.reports.userId, id)), db.select().from(S.redemptions).where(eq(S.redemptions.userId, id)), db.select().from(S.amenityVotes).where(eq(S.amenityVotes.userId, id)), db.select().from(S.notifications).where(eq(S.notifications.userId, id)),
    ]);
    const data = { exportedAt: new Date().toISOString(), account: { id, name: user!.name, phone: user!.phoneEnc ? decrypt(user!.phoneEnc) : null, city: user!.city, consentVersion: user!.consentVersion, consentAt: user!.consentAt }, bills: bills.map(({ fileId, imageHash, ...b }) => b), points: ledger, stamps, reports, redemptions: reds, amenityConfirmations: votes, notifications: notes };
    return new Response(JSON.stringify(data, null, 2), { headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="my-power-lab-data.json"', 'cache-control': 'no-store' } });
  },
});
route('DELETE account', {
  auth: 'any', limit: ['del', 3, 3600], run: async ({ user }) => {
    if (user!.isDemo) throw new ApiError(403, 'Demo accounts cannot be deleted.');
    const id = user!.id;
    const bs = await db.select({ f: S.bills.fileId }).from(S.bills).where(eq(S.bills.userId, id));
    for (const b of bs) if (b.f) await db.delete(S.files).where(eq(S.files.id, b.f));
    await db.update(S.bills).set({ fileId: null, fields: {}, userId: 'deleted' }).where(eq(S.bills.userId, id));
    await db.update(S.reports).set({ userId: null }).where(eq(S.reports.userId, id));
    await db.delete(S.amenityVotes).where(eq(S.amenityVotes.userId, id));
    await db.delete(S.stamps).where(eq(S.stamps.userId, id));
    await db.delete(S.notifications).where(eq(S.notifications.userId, id));
    await db.delete(S.sessions).where(eq(S.sessions.userId, id));
    await db.update(S.users).set({ phoneHash: null, phoneEnc: null, name: null, city: null, deletedAt: new Date() }).where(eq(S.users.id, id));
    await db.insert(S.audit).values({ id: uid('a_'), actor: id, action: 'account.delete' });
    await destroySession();
    return { ok: true };
  },
});
route('GET notifications', {
  auth: 'any', run: async ({ user }) => {
    const rows = await db.select().from(S.notifications).orderBy(S.notifications.createdAt);
    const mine = rows.filter((n) => n.userId === user!.id || (user!.outletId && n.outletId === user!.outletId && user!.role === 'dealer')).reverse().slice(0, 50);
    return { notifications: mine, unread: mine.filter((n) => !n.read).length };
  },
});
route('POST notifications/read', { auth: 'any', run: async ({ user }) => { await db.update(S.notifications).set({ read: true }).where(eq(S.notifications.userId, user!.id)); return { ok: true }; } });
void currentUser;
