'use client';
import Link from 'next/link';
import { MapPin, Clock } from 'lucide-react';
import { Badge, Card, cn } from './ui';
import { LevelBadge } from './passport';
import { AmenityIcon } from './amenities';
import { FUEL_LABEL } from '@/lib/constants';
import { useTranslations } from 'next-intl';

export function OutletCard({ o, fuel }: { o: any; fuel?: string }) {
  const t = useTranslations('common');
  const f = fuel || 'petrol';
  const shown = (o.amenities as any[]).filter((a) => ['toilet', 'air', 'food', 'atm', 'ev', 'women_run', 'solar', 'wheelchair', 'h24'].includes(a.key));
  const anyStale = shown.some((a) => a.stale && a.status === 'working');
  return (
    <Link href={`/o/${o.code}`} data-testid="outlet-card"><Card className="p-4 transition hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="truncate text-lg font-bold">{o.name}</h3><p className="flex items-center gap-1 text-sm text-mute"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">{o.address}, {o.city}</span></p></div>
        <div className="text-right">{o.prices[f] ? <><div className={cn('num text-2xl font-extrabold', o.prices[f].stale && 'text-mute')}>₹{o.prices[f].price.toFixed(2)}</div><div className="text-[11px] text-mute">{FUEL_LABEL[f]} · {o.prices[f].stale ? t('notRecent') : `${t('asOf')} ${o.prices[f].ago}`}</div></> : <div className="text-xs text-mute">No {FUEL_LABEL[f]}</div>}</div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <LevelBadge level={o.level} date={o.levelDate} />
        {o.outOfService ? <Badge tone="warn">{t('outOfService')}</Badge> : <Badge tone={o.open ? 'ok' : 'neutral'}><Clock className="mr-0.5 h-3 w-3" aria-hidden />{o.open ? t('openNow') : t('closedNow')}</Badge>}
        {o.distanceKm != null && <Badge tone="neutral" icon={false}>{o.distanceKm} km</Badge>}
        {o.routeOffKm != null && <Badge tone="neutral" icon={false}>{o.routeOffKm} km off route</Badge>}
        <Badge tone="info" icon={false}>Sample</Badge>
      </div>
      <div className={cn('mt-3 flex flex-wrap gap-1', anyStale && 'opacity-90')}>{shown.map((a) => <AmenityIcon key={a.key} k={a.key} live={a.live} stale={a.stale} disputed={a.disputed} />)}</div>
      <p className="mt-2 text-xs text-mute">{o.lastConfirmedAgo ? `Confirmed ${o.lastConfirmedAgo}` : 'No recent confirmations'}</p>
    </Card></Link>
  );
}
