import { and, eq, gte, sql, desc } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { uid } from '../crypto';
import { ISSUANCE, REDEMPTION, userAccount, makeTx, tierFor, nextTier, POINTS } from '@/lib/ledger';
import { todayIST, addDays } from '@/lib/dates';
import { voucherProvider } from '../providers';
import { ApiError } from '../api';

export async function award(userId: string, amount: number, reason: string, ref?: string) {
  const txId = uid('t_');
  const rows = makeTx(txId, ISSUANCE, userAccount(userId), amount).map((e) => ({ id: uid('l_'), ...e, reason, ref: ref ?? null }));
  await db.insert(S.ledger).values(rows);
  return amount;
}
export async function balance(userId: string) {
  const [r] = (await db.execute(sql`select coalesce(sum(amount),0)::int as b, coalesce(sum(case when amount>0 then amount else 0 end),0)::int as earned from ledger where account = ${userAccount(userId)}`)).rows as any[];
  return { balance: r.b as number, earned: r.earned as number };
}
const monthStart = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1);
export async function billPointsThisMonth(userId: string) {
  const [r] = (await db.execute(sql`select coalesce(sum(amount),0)::int as s from ledger where account = ${userAccount(userId)} and reason = 'bill' and created_at >= ${monthStart()}`)).rows as any[];
  return r.s as number;
}
export async function streakDays(userId: string) {
  const rows = await db.select({ d: S.stamps.date }).from(S.stamps).where(eq(S.stamps.userId, userId));
  const set = new Set(rows.map((r) => r.d));
  let d = todayIST(); if (!set.has(d)) d = addDays(d, -1);
  let n = 0; while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export async function passport(userId: string) {
  const b = await balance(userId);
  const stamps = await db.select({ id: S.stamps.id, date: S.stamps.date, code: S.outlets.code, name: S.outlets.name, city: S.outlets.city }).from(S.stamps).innerJoin(S.outlets, eq(S.outlets.id, S.stamps.outletId)).where(eq(S.stamps.userId, userId)).orderBy(desc(S.stamps.date));
  const entries = await db.select().from(S.ledger).where(eq(S.ledger.account, userAccount(userId))).orderBy(desc(S.ledger.createdAt)).limit(40);
  const tier = tierFor(b.earned), nt = nextTier(b.earned);
  return { ...b, tier: tier.name, next: nt ? { name: nt.name, need: nt.min - b.earned } : null, streak: await streakDays(userId), stamps, ledger: entries.map((e) => ({ id: e.id, amount: e.amount, reason: e.reason, at: e.createdAt })), billPointsThisMonth: await billPointsThisMonth(userId), cap: POINTS.billMonthlyCap, note: 'Points have no cash value.' };
}
export async function redeem(userId: string, voucherId: string) {
  const [v] = await db.select().from(S.vouchers).where(eq(S.vouchers.id, voucherId));
  if (!v || !v.active) throw new ApiError(404, 'That reward is not available.');
  if (v.stock <= 0) throw new ApiError(409, 'That reward is out of stock.');
  const [bud] = await db.select().from(S.settings).where(eq(S.settings.key, 'rewards'));
  const cap = (bud?.value as any)?.monthlyBudgetPoints ?? 0;
  const [spent] = (await db.execute(sql`select coalesce(sum(cost),0)::int as s from redemptions where created_at >= ${monthStart()}`)).rows as any[];
  if (spent.s + v.cost > cap) throw new ApiError(409, 'The monthly rewards budget has been reached. Rewards open again next month.');
  const b = await balance(userId);
  if (b.balance < v.cost) throw new ApiError(400, `You need ${v.cost - b.balance} more points for this reward.`);
  const issued = await voucherProvider.issue(v.brand);
  const txId = uid('t_');
  await db.insert(S.ledger).values(makeTx(txId, userAccount(userId), REDEMPTION, v.cost).map((e) => ({ id: uid('l_'), ...e, reason: 'redeem', ref: v.id })));
  await db.update(S.vouchers).set({ stock: sql`${S.vouchers.stock} - 1` }).where(eq(S.vouchers.id, v.id));
  const id = uid('rd_');
  await db.insert(S.redemptions).values({ id, userId, voucherId: v.id, code: issued.code, cost: v.cost });
  return { id, code: issued.code, sample: issued.sample, voucher: v, balance: b.balance - v.cost };
}
export async function budgetStatus() {
  const [bud] = await db.select().from(S.settings).where(eq(S.settings.key, 'rewards'));
  const cap = (bud?.value as any)?.monthlyBudgetPoints ?? 0;
  const [spent] = (await db.execute(sql`select coalesce(sum(cost),0)::int as s from redemptions where created_at >= ${monthStart()}`)).rows as any[];
  return { cap, spent: spent.s as number, left: Math.max(0, cap - spent.s) };
}
