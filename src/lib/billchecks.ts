/** Deterministic bill checks. No I/O. */
export interface BillFields {
  outletCode: string | null; dateTime: string | null; product: string | null;
  litres: number | null; rate: number | null; amount: number | null;
  pump: number | null; billNo: string | null;
}
export interface Check { key: string; ok: boolean; label: string; detail: string }

export const approx = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

export function checkMath(b: BillFields): Check {
  if (b.litres == null || b.rate == null || b.amount == null) return { key: 'math', ok: false, label: 'Litres × rate = amount', detail: 'Litres, rate or amount is missing' };
  const exp = b.litres * b.rate;
  const ok = approx(exp, b.amount, Math.max(1, b.amount * 0.005));
  return { key: 'math', ok, label: 'Litres × rate = amount', detail: ok ? `${b.litres} L × ₹${b.rate} = ₹${b.amount}` : `${b.litres} L × ₹${b.rate} is ₹${exp.toFixed(2)}, but the bill says ₹${b.amount}` };
}
export function checkRate(b: BillFields, published: number | null): Check {
  if (b.rate == null) return { key: 'rate', ok: false, label: 'Rate matches published price', detail: 'No rate on the bill' };
  if (published == null) return { key: 'rate', ok: true, label: 'Rate matches published price', detail: 'No published price to compare with, so not checked' };
  const ok = approx(b.rate, published, 1.0);
  return { key: 'rate', ok, label: 'Rate matches published price', detail: ok ? `₹${b.rate} vs published ₹${published}` : `Bill rate ₹${b.rate} differs from the outlet's published ₹${published}` };
}
export function checkDate(b: BillFields, now = new Date()): Check {
  if (!b.dateTime) return { key: 'date', ok: false, label: 'Bill is dated', detail: 'No date or time on the bill' };
  const t = Date.parse(b.dateTime);
  if (Number.isNaN(t)) return { key: 'date', ok: false, label: 'Bill is dated', detail: 'Date could not be read' };
  const age = (now.getTime() - t) / 86400000;
  if (age < -0.1) return { key: 'date', ok: false, label: 'Bill is dated', detail: 'The bill date is in the future' };
  if (age > 7) return { key: 'date', ok: false, label: 'Bill is dated', detail: 'Bills older than 7 days cannot be added' };
  return { key: 'date', ok: true, label: 'Bill is dated', detail: 'Dated within the last 7 days' };
}
export interface PriorBill { id: string; userId: string; outletId: string; billNo: string | null; imageHash: string; dateTime: string | null; amount: number | null; phash?: string | null }
/** Number of differing bits between two hex hashes of equal length (Infinity if not comparable). */
export function hamming(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b || a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}
/** A re-photographed copy of the same bill: look-alike image at the same outlet, the same day and the same amount. */
export const PHASH_MAX_BITS = 12;
export function samePhotographedBill(b: BillFields & { outletId: string; phash?: string | null }, p: PriorBill): boolean {
  if (p.outletId !== b.outletId || hamming(b.phash, p.phash) > PHASH_MAX_BITS) return false;
  if (b.amount == null || p.amount == null || Math.abs(b.amount - p.amount) > 0.5) return false;
  return !b.dateTime || !p.dateTime || b.dateTime.slice(0, 10) === p.dateTime.slice(0, 10);
}
/** Duplicate = same image bytes, or same outlet + bill number (+ same date when present). */
export function findDuplicate(b: BillFields & { outletId: string; imageHash: string; phash?: string | null }, prior: PriorBill[]): PriorBill | null {
  for (const p of prior) {
    if (p.imageHash === b.imageHash) return p;
    if (samePhotographedBill(b, p)) return p;
    if (b.billNo && p.billNo && p.outletId === b.outletId && p.billNo.trim().toLowerCase() === b.billNo.trim().toLowerCase()) {
      if (!b.dateTime || !p.dateTime || b.dateTime.slice(0, 10) === p.dateTime.slice(0, 10)) return p;
    }
  }
  return null;
}
export const lowConfidence = (conf: Record<string, number>, threshold = 0.75) => Object.entries(conf).filter(([, v]) => v < threshold).map(([k]) => k);
