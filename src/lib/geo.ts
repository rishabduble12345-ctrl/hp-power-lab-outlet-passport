'use client';
import { useEffect, useState } from 'react';
export interface Where { lat?: number; lng?: number; city?: string; label?: string }
const KEY = 'pl_where';
export function useWhere() {
  const [where, setWhere] = useState<Where>({});
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setWhere(JSON.parse(s)); } catch { /* ignore */ } }, []);
  const set = (w: Where) => { setWhere(w); try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* ignore */ } };
  const locate = () => new Promise<Where>((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Location is not available in this browser. Enter a city or PIN instead.'));
    navigator.geolocation.getCurrentPosition((p) => { const w = { lat: p.coords.latitude, lng: p.coords.longitude, label: 'My location' }; set(w); res(w); }, () => rej(new Error('Location permission was not given. Enter a city or PIN instead.')), { timeout: 8000 });
  });
  return { where, set, locate };
}

const SHARE_KEY = 'pl_share_loc';
/** Optional "prove I am at the pump" location. Off by default; the choice is remembered on this device only. */
export function useShareLocation() {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem(SHARE_KEY) === '1'); } catch { /* ignore */ } }, []);
  const toggle = (v: boolean) => { setOn(v); try { localStorage.setItem(SHARE_KEY, v ? '1' : '0'); } catch { /* ignore */ } };
  const position = (): Promise<{ lat: number; lng: number } | null> => new Promise((res) => {
    if (!on || typeof navigator === 'undefined' || !navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 6000, maximumAge: 60_000 });
  });
  return { on, toggle, position };
}
