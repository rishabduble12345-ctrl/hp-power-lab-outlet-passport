'use client';
import { Toilet, Wind, Utensils, Landmark, Zap, Heart, Sun, Accessibility, Clock3 } from 'lucide-react';
import { AMENITIES, SOURCE_TIER } from '@/lib/constants';
import { cn } from './ui';

const ICON: Record<string, any> = { toilet: Toilet, air: Wind, food: Utensils, atm: Landmark, ev: Zap, women_run: Heart, solar: Sun, wheelchair: Accessibility, h24: Clock3 };
export const amLabel = (k: string, lang: 'en' | 'hi' = 'en') => { const a = AMENITIES.find((x) => x.key === k); return a ? (lang === 'hi' ? a.hi : a.label) : k; };
export function AmenityIcon({ k, live, stale, disputed, label, size = 'sm' }: { k: string; live: boolean; stale?: boolean; disputed?: boolean; label?: string; size?: 'sm' | 'md' }) {
  const I = ICON[k] ?? Clock3;
  const state = disputed ? 'disputed' : live ? 'confirmed now' : stale ? 'not recently confirmed' : 'not available';
  return <span title={`${amLabel(k)}: ${state}`} className={cn('inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold', live ? 'bg-okbg text-ok' : disputed ? 'bg-warnbg text-warn' : 'bg-surface2 text-mute', !live && 'opacity-70', size === 'md' && 'px-2 py-1.5 text-sm')}>
    <I className="h-4 w-4" aria-hidden /><span className={label === undefined ? 'sr-only' : ''}>{label ?? `${amLabel(k)}: ${state}`}</span>
  </span>;
}
export const tierLabel = (s: string) => SOURCE_TIER[s] ?? s;
