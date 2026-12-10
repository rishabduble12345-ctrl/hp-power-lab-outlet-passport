'use client';
import { motion } from 'framer-motion';
import { claimLabel, shortDate, type Level } from '@/lib/claims';
import { useLocale } from 'next-intl';
import { cn, Badge } from './ui';
import { brand } from '@/brand.config';

/** Circular dated stamp. `landing` plays the stamp-lands animation. */
export function Stamp({ date, label, sub, size = 96, tone = 'blue', landing = false, rotate = -8 }: { date: string; label?: string; sub?: string; size?: number; tone?: 'blue' | 'red' | 'grey'; landing?: boolean; rotate?: number }) {
  const col = tone === 'red' ? '#E4002B' : tone === 'grey' ? '#8a847b' : '#0A3D91';
  const id = `sp${Math.abs((date + (label ?? '') + (sub ?? '')).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7))}`;
  const [d, m] = shortDate(date).split(' ');
  const svg = (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Stamp ${label ?? ''} ${shortDate(date)}`} className="stamp-ring" style={{ transform: `rotate(${rotate}deg)` }}>
      <defs><path id={id} d="M 50,50 m -33,0 a 33,33 0 1,1 66,0 a 33,33 0 1,1 -66,0" /></defs>
      <circle cx="50" cy="50" r="46" fill="none" stroke={col} strokeWidth="3" /><circle cx="50" cy="50" r="40" fill="none" stroke={col} strokeWidth="1" strokeDasharray="2 2" />
      <text fontSize="8.5" fontWeight="700" fill={col} letterSpacing="1.5"><textPath href={`#${id}`} startOffset="2%">{(label ?? brand.name).toUpperCase().slice(0, 26)} · {(sub ?? '').toUpperCase().slice(0, 14)}</textPath></text>
      <text x="50" y="52" textAnchor="middle" fontSize="22" fontWeight="800" fill={col} className="num">{d}</text>
      <text x="50" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill={col} letterSpacing="2">{m?.toUpperCase()}</text>
    </svg>
  );
  if (!landing) return svg;
  return <motion.div initial={{ scale: 2.4, opacity: 0, rotate: 12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.15 }}>{svg}</motion.div>;
}

/** The ladder as five stamped steps. `level` highlights what is reached. */
export function Ladder({ level, date, compact = false, nozzleLevels }: { level?: number; date?: string | null; compact?: boolean; nozzleLevels?: { number: number; level: number }[] }) {
  const lang = useLocale() as 'en' | 'hi';
  return (
    <ol className={cn('grid gap-2', 'grid-cols-5')} aria-label="Claims ladder">
      {([0, 1, 2, 3, 4] as Level[]).map((l) => {
        const reached = level !== undefined && l <= level && level > 0 ? l > 0 : false;
        const current = level === l;
        return (
          <li key={l} className={cn('relative min-w-0 rounded-xl border-2 p-1.5 text-center sm:p-2', current ? 'border-brand bg-brand-soft' : reached ? 'border-line bg-surface' : 'border-dashed border-line bg-transparent opacity-80')}>
            <div className={cn('mx-auto flex items-center justify-center rounded-full border-[3px] font-extrabold num', compact ? 'h-9 w-9 text-base' : 'h-9 w-9 text-base sm:h-12 sm:w-12 sm:text-xl', current ? 'border-brand text-link' : reached ? 'border-brand/50 text-link' : 'border-line text-mute')} style={{ transform: `rotate(${(l - 2) * 4}deg)` }}>{l}</div>
            <div className={cn('mt-1 font-semibold leading-tight', 'break-words hyphens-auto', compact ? 'text-[9px]' : 'text-[10px] sm:text-sm')}>{claimLabel(l, lang)}</div>
            {current && date && !compact && <div className="mt-0.5 text-xs text-mute">{shortDate(date)}</div>}
            {current && <span className="sr-only"> (current level)</span>}
            {nozzleLevels && !compact && <div className="mt-1 text-[11px] text-mute">{nozzleLevels.filter((n) => n.level === l).map((n) => `Pump ${n.number}`).join(', ')}</div>}
          </li>
        );
      })}
    </ol>
  );
}
export function LevelBadge({ level, date, label }: { level: number; date?: string | null; label?: string }) {
  const lang = useLocale() as 'en' | 'hi';
  const tone = level >= 4 ? 'ok' : level === 3 ? 'ok' : level >= 1 ? 'info' : 'neutral';
  return <Badge tone={tone as any}>{label ?? `Level ${level}: ${claimLabel(level as Level, lang)}`}{date ? ` · ${shortDate(date)}` : ''}</Badge>;
}
