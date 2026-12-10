'use client';
import { useEffect } from 'react';
export function PwaRegister() {
  useEffect(() => { if ('serviceWorker' in navigator && location.protocol !== 'http:' || location.hostname === 'localhost') navigator.serviceWorker?.register('/sw.js').catch(() => {}); }, []);
  return null;
}
