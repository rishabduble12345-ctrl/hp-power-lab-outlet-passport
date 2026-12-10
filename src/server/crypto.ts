import crypto from 'crypto';
import { env } from './env';

const key = () => crypto.createHash('sha256').update(env.encKey).digest();
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(blob: string): string {
  const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
export const hmac = (v: string) => crypto.createHmac('sha256', key()).update(v).digest('hex');
export const sha256 = (v: string | Buffer) => crypto.createHash('sha256').update(v).digest('hex');
export const uid = (p = '') => p + crypto.randomBytes(9).toString('base64url');
export const token = () => crypto.randomBytes(32).toString('base64url');
export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  return salt.toString('base64') + '.' + crypto.scryptSync(pw, salt, 32).toString('base64');
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [s, h] = stored.split('.');
  const got = crypto.scryptSync(pw, Buffer.from(s, 'base64'), 32);
  const want = Buffer.from(h, 'base64');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
export const normalizePhone = (raw: string): string | null => {
  const d = raw.replace(/[^\d]/g, '');
  const t = d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
  return /^[6-9]\d{9}$/.test(t) ? t : null;
};
export const maskPhone = (p: string) => `+91 ${p.slice(0, 2)}••••••${p.slice(-2)}`;
