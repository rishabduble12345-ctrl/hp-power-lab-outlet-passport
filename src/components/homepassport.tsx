'use client';
import Link from 'next/link';
import { useApi } from '@/lib/api';
import { Ladder, Stamp } from './passport';
import { Skeleton, Badge } from './ui';
import { claimSentence, type Level } from '@/lib/claims';
import { Zap, Toilet } from 'lucide-react';

/** A live card from the seeded streak outlet. All data is sample data. */
export function HomePassport() {
  const { data, loading } = useApi<any>('outlets/KOL-01');
  if (loading || !data) return <div className="passport p-5 space-y-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-10" /></div>;
  const o = data.outlet;
  return (
    <div className="passport shadow-soft rotate-1 sm:rotate-2">
      <div className="flex items-start justify-between gap-3 p-5">
        <div><div className="text-xs font-bold uppercase tracking-widest text-signal">Outlet Passport</div><h2 className="text-xl font-extrabold">{o.name}</h2><p className="text-sm text-mute">{o.address}, {o.city}</p><div className="mt-2 flex flex-wrap gap-1"><Badge tone="ok">{o.open ? 'Open now' : 'Closed now'}</Badge><Badge tone="info">Sample outlet</Badge></div></div>
        {data.proof.date && <Stamp date={data.proof.date} label={o.code} sub={data.proof.label} size={92} />}
      </div>
      <div className="perf" />
      <div className="space-y-3 p-5">
        <Ladder level={data.proof.level} date={data.proof.date} compact />
        <ul className="space-y-1 text-sm">{data.proof.nozzles.slice(0, 3).map((n: any) => <li key={n.number} className="flex items-center gap-2"><Zap className="h-4 w-4 text-signal" aria-hidden />{claimSentence(n.number, n.level as Level, n.date)}</li>)}</ul>
        <div className="flex items-center gap-2 text-sm text-mute"><Toilet className="h-4 w-4" aria-hidden />Amenities confirmed by customers, with times</div>
        <Link href="/o/KOL-01" className="font-semibold text-link underline">Open this passport</Link>
      </div>
    </div>
  );
}
