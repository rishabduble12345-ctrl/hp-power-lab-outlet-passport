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
