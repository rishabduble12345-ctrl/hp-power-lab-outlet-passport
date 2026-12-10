'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { LocateFixed, Route as RouteIcon, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { useWhere } from '@/lib/geo';
import { AMENITIES, FUELS, FUEL_LABEL } from '@/lib/constants';
import { Button, Container, ErrorBox, Input, Notice, PageTitle, Select, SkeletonCards, Switch, cn, Tabs } from '@/components/ui';
import { OutletCard } from '@/components/outletcard';
import { claimLabel, type Level } from '@/lib/claims';
import { useTranslations } from 'next-intl';

const MapView = dynamic(() => import('@/components/mapview'), { ssr: false, loading: () => <div className="skeleton h-[380px]" /> });
const AM_FILTERS = AMENITIES.filter((a) => a.key !== 'h24');

function Discover() {
  const t = useTranslations('nav'); const sp = useSearchParams();
  const { where, set, locate } = useWhere();
  const [f, setF] = useState({ fuel: '', minLevel: '', open: false, amenities: [] as string[], sort: 'proof', q: '', from: sp.get('from') ?? '', to: sp.get('to') ?? '', corridor: sp.get('corridor') ?? '' });
  const [place, setPlace] = useState(''); const [route, setRoute] = useState(!!(sp.get('from') && sp.get('to')));
  const [data, setData] = useState<any>(null); const [err, setErr] = useState(''); const [loading, setLoading] = useState(true); const [view, setView] = useState('list'); const [showF, setShowF] = useState(false);
  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (f.fuel) p.set('fuel', f.fuel); if (f.minLevel) p.set('minLevel', f.minLevel); if (f.open) p.set('open', '1'); if (f.amenities.length) p.set('amenities', f.amenities.join(',')); if (f.q) p.set('q', f.q); if (f.corridor) p.set('corridor', f.corridor);
    if (route && f.from && f.to) { p.set('from', f.from); p.set('to', f.to); }
    else if (where.lat != null) { p.set('lat', String(where.lat)); p.set('lng', String(where.lng)); } else if (where.city) p.set('city', where.city);
    p.set('sort', f.sort === 'distance' && !route && where.lat == null && !where.city ? 'proof' : f.sort);
    return p.toString();
  }, [f, where, route]);
  useEffect(() => { let live = true; setLoading(true); api('outlets?' + qs).then((d) => { if (live) { setData(d); setErr(''); } }).catch((e) => live && setErr(e.message)).finally(() => live && setLoading(false)); return () => { live = false; }; }, [qs]);
  const toggleAm = (k: string) => setF({ ...f, amenities: f.amenities.includes(k) ? f.amenities.filter((x) => x !== k) : [...f.amenities, k] });
  const useMyLoc = async () => { try { await locate(); setErr(''); setF({ ...f, sort: 'distance' }); } catch (e: any) { setErr(e.message); } };
  const setPlaceNow = async () => { if (!place.trim()) return; try { const g = await api('geocode?q=' + encodeURIComponent(place)); set({ lat: g.lat, lng: g.lng, city: place, label: g.label }); setF({ ...f, sort: 'distance' }); setErr(''); } catch (e: any) { setErr(e.message); } };
  return (
    <Container>
      <PageTitle title={t('discover')} sub="About 60 sample outlets in Kolkata, Delhi NCR and Bengaluru, plus highway corridors." />
      <div className="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft">
        <div className="flex flex-wrap gap-2">
          <Input className="min-w-[180px] flex-1" placeholder="Search name, area or PIN" aria-label="Search outlets" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Button v="ghost" onClick={useMyLoc}><LocateFixed className="h-4 w-4" aria-hidden />Use my location</Button>
          <Button v="ghost" onClick={() => setShowF(!showF)} aria-expanded={showF}><SlidersHorizontal className="h-4 w-4" aria-hidden />Filters</Button>
          <Button v={route ? 'primary' : 'ghost'} onClick={() => setRoute(!route)} aria-pressed={route}><RouteIcon className="h-4 w-4" aria-hidden />On my route</Button>
        </div>
        <div className="flex flex-wrap gap-2"><Input className="min-w-[180px] flex-1" placeholder="Or type a city or 6-digit PIN" aria-label="City or PIN" value={place} onChange={(e) => setPlace(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setPlaceNow()} /><Button v="outline" onClick={setPlaceNow}>Set place</Button>{where.label && <span className="self-center text-sm text-mute">Near: {where.label}</span>}</div>
        {route && <div className="flex flex-wrap gap-2"><Input className="min-w-[140px] flex-1" placeholder="From (e.g. Kolkata)" aria-label="Route from" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /><Input className="min-w-[140px] flex-1" placeholder="To (e.g. Siliguri)" aria-label="Route to" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /><div className="flex gap-1 self-center text-xs"><button className="rounded-full bg-surface2 px-2 py-1" onClick={() => setF({ ...f, from: 'Kolkata', to: 'Siliguri' })}>Kolkata → Siliguri</button><button className="rounded-full bg-surface2 px-2 py-1" onClick={() => setF({ ...f, from: 'Delhi', to: 'Jaipur' })}>Delhi → Jaipur</button></div></div>}
        <div className="flex flex-wrap gap-2">{FUELS.map((x) => <button key={x} aria-pressed={f.fuel === x} onClick={() => setF({ ...f, fuel: f.fuel === x ? '' : x })} className={cn('min-h-touch rounded-full border-2 px-4 text-sm font-semibold', f.fuel === x ? 'border-brand bg-brand text-white' : 'border-line')}>{FUEL_LABEL[x]}</button>)}
          <label className="ml-auto flex items-center gap-2 text-sm font-semibold">Open now <Switch checked={f.open} onChange={(v) => setF({ ...f, open: v })} label="Open now" /></label></div>
        {showF && <div className="space-y-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-3"><label className="text-sm font-semibold">Proof level at least <Select value={f.minLevel} onChange={(e) => setF({ ...f, minLevel: e.target.value })} aria-label="Minimum proof level"><option value="">Any</option>{[1, 2, 3, 4].map((l) => <option key={l} value={l}>{l}: {claimLabel(l as Level)}</option>)}</Select></label>
            <label className="text-sm font-semibold">Sort by <Select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} aria-label="Sort"><option value="proof">Proof level</option><option value="price">Price (low first)</option><option value="distance">Distance</option></Select></label></div>
          <div><div className="mb-1 text-sm font-semibold">Amenities confirmed working</div><div className="flex flex-wrap gap-2">{AM_FILTERS.map((a) => <button key={a.key} aria-pressed={f.amenities.includes(a.key)} onClick={() => toggleAm(a.key)} className={cn('min-h-[40px] rounded-full border-2 px-3 text-sm font-semibold', f.amenities.includes(a.key) ? 'border-brand bg-brand text-white' : 'border-line')}>{a.label}</button>)}<button aria-pressed={f.amenities.includes('h24')} onClick={() => toggleAm('h24')} className={cn('min-h-[40px] rounded-full border-2 px-3 text-sm font-semibold', f.amenities.includes('h24') ? 'border-brand bg-brand text-white' : 'border-line')}>24x7</button></div></div>
        </div>}
      </div>
      {err && <ErrorBox error={err} />}
      {data?.note && <Notice tone="warn" className="mb-3">{data.note}</Notice>}
      <div className="mb-3 flex items-center justify-between"><p className="text-sm text-mute" aria-live="polite">{loading ? 'Searching…' : `${data?.total ?? 0} outlets`}{data?.originLabel ? ` near ${data.originLabel}` : ''}. Prices are samples.</p><div className="md:hidden"><Tabs value={view} onChange={setView} tabs={[{ key: 'list', label: 'List' }, { key: 'map', label: 'Map' }]} label="View" /></div></div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className={cn('space-y-3', view === 'map' && 'hidden md:block')}>
          {loading && !data ? <SkeletonCards n={4} /> : data?.outlets?.length ? data.outlets.map((o: any) => <OutletCard key={o.code} o={o} fuel={f.fuel} />) : !loading && <div className="rounded-card border border-line p-6 text-center text-mute">No outlets match. Try removing a filter.</div>}
        </div>
        <div className={cn('md:sticky md:top-20 md:self-start', view === 'list' && 'hidden md:block')}>{data && <MapView outlets={data.outlets} center={data.origin} height={460} />}</div>
      </div>
    </Container>
  );
}
export default function Page() { return <Suspense><Discover /></Suspense>; }
