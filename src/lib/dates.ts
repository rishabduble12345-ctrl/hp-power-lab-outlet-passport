const IST = 5.5 * 3600_000;
export const todayIST = (now = Date.now()) => new Date(now + IST).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
export const lastNDates = (n: number, end = todayIST()) => Array.from({ length: n }, (_, i) => addDays(end, -(n - 1 - i)));
export function ago(d: Date | string | number | null | undefined, now = Date.now()): string {
  if (!d) return 'never';
  const ms = now - new Date(d).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
const tf = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
export const stamp = (d: Date | string | number) => tf.format(new Date(d)).replace(',', '');
export const STALE_AMENITY_H = 48, STALE_PRICE_H = 36;
export const isStale = (d: Date | string | null | undefined, hours: number) => !d || Date.now() - new Date(d).getTime() > hours * 3600_000;
