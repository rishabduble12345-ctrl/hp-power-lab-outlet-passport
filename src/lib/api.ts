'use client';
import { useCallback, useEffect, useState } from 'react';

export class ApiFail extends Error { constructor(public status: number, msg: string, public data?: any) { super(msg); } }
const csrf = () => (typeof document === 'undefined' ? '' : document.cookie.split('; ').find((c) => c.startsWith('csrf='))?.slice(5) ?? '');

export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const method = opts.method ?? (opts.body || opts.form ? 'POST' : 'GET');
  const headers: Record<string, string> = { 'x-csrf-token': csrf() };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form; else if (opts.body !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(opts.body); }
  const r = await fetch('/api/' + path.replace(/^\//, ''), { method, headers, body, credentials: 'same-origin' });
  const ct = r.headers.get('content-type') ?? '';
  const data = ct.includes('json') ? await r.json().catch(() => ({})) : null;
  if (!r.ok) throw new ApiFail(r.status, data?.error ?? 'Something went wrong. Please try again.', data);
  return (data ?? (r as any)) as T;
}

/** Tiny SWR-style hook: data, loading skeleton state, error, reload. */
export function useApi<T = any>(path: string | null, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError(null);
    try { setData(await api<T>(path)); } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { load(); }, [load, ...deps]);
  return { data, error, loading, reload: load, setData };
}

export function useMe() {
  const { data, reload, loading } = useApi<{ user: any; demoMode: boolean }>('me');
  return { user: data?.user ?? null, demoMode: !!data?.demoMode, reload, loading };
}
