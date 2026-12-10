/** Double-entry points ledger arithmetic. Entries are immutable; every transaction nets to zero. */
export interface Entry { txId: string; account: string; amount: number }
export const ISSUANCE = 'system:issuance';
export const REDEMPTION = 'system:redemption';
export const userAccount = (id: string) => `user:${id}`;

export function makeTx(txId: string, from: string, to: string, amount: number): Entry[] {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Amount must be a positive whole number');
  if (from === to) throw new Error('Accounts must differ');
  return [{ txId, account: from, amount: -amount }, { txId, account: to, amount }];
}
export function balances(entries: Entry[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.account, (m.get(e.account) ?? 0) + e.amount);
  return m;
}
export function isBalanced(entries: Entry[]): boolean {
  const per = new Map<string, number>();
  for (const e of entries) per.set(e.txId, (per.get(e.txId) ?? 0) + e.amount);
  return [...per.values()].every((v) => v === 0);
}
export function canSpend(entries: Entry[], user: string, amount: number): boolean {
  return (balances(entries).get(userAccount(user)) ?? 0) >= amount;
}

export const POINTS = { signup: 50, bill: 20, amenity: 5, report: 10, billMonthlyCap: 400 };
export const TIERS = [{ name: 'Bronze', min: 0 }, { name: 'Silver', min: 300 }, { name: 'Gold', min: 800 }] as const;
export function tierFor(lifetime: number) { return [...TIERS].reverse().find((t) => lifetime >= t.min)!; }
export function nextTier(lifetime: number) { return TIERS.find((t) => t.min > lifetime) ?? null; }
