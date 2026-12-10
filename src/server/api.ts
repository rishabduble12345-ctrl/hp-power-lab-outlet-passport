import { NextRequest, NextResponse } from 'next/server';
import { ZodError, ZodTypeAny } from 'zod';
import { ready } from '@/db';
import type { Role, User } from './auth';

export class ApiError extends Error { constructor(public status: number, message: string, public extra?: any) { super(message); } }

export interface Ctx { req: NextRequest; user: User | null; body: any; q: URLSearchParams; p: Record<string, string>; ip: string }
export interface Handler { auth?: Role[] | 'any'; schema?: ZodTypeAny; limit?: [string, number, number]; run(c: Ctx): Promise<any> }
export const routes = new Map<string, Handler>();
export const route = (spec: string, h: Handler | ((c: Ctx) => Promise<any>)) => routes.set(spec, typeof h === 'function' ? { run: h } : h);

// in-memory sliding window (single web instance); swap for Redis/Key Value when scaling out
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowSec: number) {
  const now = Date.now(); const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowSec * 1000 }); return; }
  if (++h.n > max) throw new ApiError(429, 'Too many requests. Please try again in a little while.', { retryAfter: Math.ceil((h.reset - now) / 1000) });
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (v.reset < n) hits.delete(k); }, 60_000).unref?.();

function match(pattern: string, segs: string[]): Record<string, string> | null {
  const ps = pattern.split('/');
  if (ps.length !== segs.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < ps.length; i++) {
    if (ps[i].startsWith(':')) out[ps[i].slice(1)] = decodeURIComponent(segs[i]);
    else if (ps[i] !== segs[i]) return null;
  }
  return out;
}
const sameOrigin = (req: NextRequest) => {
  const o = req.headers.get('origin');
  if (!o) return true;
  try { return new URL(o).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host')); } catch { return false; }
};

export async function dispatch(req: NextRequest, path: string[]): Promise<Response> {
  try {
    await import('./routes');
    await ready();
    const method = req.method;
    let found: { h: Handler; p: Record<string, string> } | null = null;
    for (const [spec, h] of routes) {
      const [m, pat] = spec.split(' ');
      if (m !== method) continue;
      const p = match(pat, path);
      if (p) { found = { h, p }; break; }
    }
    if (!found) throw new ApiError(404, 'Not found');
    const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
    if (method !== 'GET' && method !== 'HEAD') {
      if (!sameOrigin(req)) throw new ApiError(403, 'Bad origin');
      const c = req.cookies.get('csrf')?.value;
      if (!c || c !== req.headers.get('x-csrf-token')) throw new ApiError(403, 'Security check failed. Reload the page and try again.');
    }
    rateLimit(`g:${ip}`, 300, 60);
    const { currentUser } = await import('./auth');
    const user = await currentUser();
    const { h, p } = found;
    if (h.auth) {
      if (!user) throw new ApiError(401, 'Please sign in first.');
      if (h.auth !== 'any' && !h.auth.includes(user.role as Role) && user.role !== 'admin') throw new ApiError(403, 'Your role cannot do this.');
    }
    if (h.limit) rateLimit(`${h.limit[0]}:${user?.id ?? ip}`, h.limit[1], h.limit[2]);
    let body: any = {};
    if (method !== 'GET' && method !== 'HEAD') {
      const ct = req.headers.get('content-type') ?? '';
      if (ct.includes('multipart/form-data')) { const f = await req.formData(); body = {}; f.forEach((v, k) => { body[k] = v; }); }
      else if (ct.includes('json')) body = await req.json().catch(() => { throw new ApiError(400, 'Invalid JSON'); });
    }
    if (h.schema) body = h.schema.parse(body);
    const out = await h.run({ req, user, body, q: req.nextUrl.searchParams, p, ip });
    if (out instanceof Response) return out;
    return NextResponse.json(out ?? { ok: true }, { headers: { 'cache-control': 'no-store' } });
  } catch (e: any) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status, headers: e.status === 429 ? { 'retry-after': String(e.extra?.retryAfter ?? 30) } : {} });
    if (e instanceof ZodError) return NextResponse.json({ error: e.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ') }, { status: 400 });
    console.error('[api]', req.method, path.join('/'), e);
    return NextResponse.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
  }
}

export async function flagOn(name: string): Promise<boolean> {
  const { db } = await import('@/db');
  const { settings } = await import('@/db/schema');
  const { eq } = await import('drizzle-orm');
  const [f] = await db.select().from(settings).where(eq(settings.key, 'flags'));
  return (f?.value as any)?.[name] !== false;
}
