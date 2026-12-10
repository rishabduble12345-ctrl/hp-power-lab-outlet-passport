'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Check, X as XIcon, Zap, ThumbsUp, ThumbsDown } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge, Button, Card, Notice, cn } from './ui';
import { LevelBadge, Ladder, Stamp } from './passport';
import { AmenityIcon, amLabel, tierLabel } from './amenities';
import { FUEL_LABEL, PEOPLE_KEYS, AMENITIES } from '@/lib/constants';
import { claimLabel, claimMeaning, claimSentence, type Level } from '@/lib/claims';
import { useLocale } from 'next-intl';
import { useShareLocation } from '@/lib/geo';
import { ShareLocation } from './sharelocation';

export function ProofSection({ d, pump }: { d: any; pump?: number | null }) {
  const lang = useLocale() as 'en' | 'hi';
  return (
    <div className="space-y-4">
      <Ladder level={d.proof.level} date={d.proof.date} nozzleLevels={d.proof.nozzles} />
      <p className="text-sm text-mute">The outlet shows its lowest nozzle. Each nozzle below shows its own level and date.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {d.proof.nozzles.map((n: any) => (
          <li key={n.number}><Card className={cn('flex items-center gap-3 p-4', pump === n.number && 'border-signal ring-2 ring-signal')}>
            {n.date ? <Stamp date={n.date} label={`PUMP ${n.number}`} sub={claimLabel(n.level as Level, 'en').slice(0, 14)} size={72} tone={n.level === 0 ? 'grey' : n.level >= 3 ? 'red' : 'blue'} /> : <div className="grid h-[72px] w-[72px] place-items-center rounded-full border-4 border-dashed border-line text-mute">–</div>}
            <div><div className="font-bold">{claimSentence(n.number, n.level as Level, n.date)}</div><div className="text-sm text-mute">{FUEL_LABEL[n.fuel]} · {claimMeaning(n.level as Level, lang)}</div></div>
          </Card></li>
        ))}
      </ul>
    </div>
  );
}

export function PricesSection({ d }: { d: any }) {
  const fuels = d.prices.filter((p: any) => p.fuel !== 'ev');
  const ev = d.prices.find((p: any) => p.fuel === 'ev');
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">{fuels.map((p: any) => { const av = d.availability.find((a: any) => a.fuel === p.fuel && !a.expired); return (
        <Card key={p.fuel} className="p-4"><div className="text-sm font-semibold text-mute">{FUEL_LABEL[p.fuel]}</div><div className={cn('num text-3xl font-extrabold', p.stale && 'text-mute')}>₹{p.price.toFixed(2)}<span className="text-sm font-semibold text-mute">/{p.fuel === 'cng' ? 'kg' : 'L'}</span></div>
          <div className="text-xs text-mute">{p.stale ? 'Not recently confirmed · ' : ''}As of {p.ago} · Sample price</div>
          {av && <div className="mt-2"><Badge tone={av.value === 'available' ? 'ok' : 'warn'}>{av.value === 'available' ? 'Available' : 'Not available now'} (dealer says)</Badge></div>}
        </Card>); })}</div>
      {ev && <Card className="p-4"><div className="mb-2 flex items-center gap-2 font-bold"><Zap className="h-5 w-5 text-signal" aria-hidden />EV charging · <span className="num">₹{ev.price.toFixed(2)}/kWh</span><span className="text-xs font-normal text-mute">as of {ev.ago} · Sample tariff</span></div>
        <ul className="grid gap-2 sm:grid-cols-2">{d.chargers.map((c: any) => (
          <li key={c.id} className="rounded-xl bg-surface2 p-3"><div className="flex items-center justify-between"><span className="font-semibold">{c.label} · {c.kw} kW</span>
            {c.status === 'available' ? <Badge tone="ok">Available</Badge> : c.status === 'reported_dead' ? <Badge tone="bad">Reported not working</Badge> : c.status === 'fault' ? <Badge tone="bad">Out of order</Badge> : <Badge tone="neutral">In use</Badge>}</div>
            {c.status === 'reported_dead' && <p className="mt-1 text-xs text-mute">The dealer shows it as {c.dealerSays}. Customers reported it not working {c.reportedAgo}.</p>}</li>))}</ul></Card>}
    </div>
  );
}

export function AmenitiesSection({ d, canVote, onVoted }: { d: any; canVote?: boolean; onVoted?: () => void }) {
  const [msg, setMsg] = useState<{ k: string; text: string; tone: 'ok' | 'warn' | 'bad' }[]>([]);
  const share = useShareLocation();
  const vote = async (key: string, yes: boolean) => {
    try { const pos = await share.position(); const r = await api(`outlets/${d.outlet.code}/confirm`, { body: { key, yes, ...(pos ?? {}) } }); setMsg((m) => [{ k: key, text: r.message + (r.points ? ` +${r.points} points.` : ''), tone: r.state === 'disputed' ? 'warn' : 'ok' }, ...m]); onVoted?.(); }
    catch (e: any) { setMsg((m) => [{ k: key, text: e.status === 401 || /sign in/i.test(e.message) ? 'Sign in to confirm. Browsing never needs a login.' : e.message, tone: 'bad' }, ...m]); }
  };
  return (
    <div className="space-y-3">
      {canVote && <ShareLocation on={share.on} toggle={share.toggle} />}
      <ul className="grid gap-3 sm:grid-cols-2">{d.amenities.filter((a: any) => AMENITIES.some((x) => x.key === a.key)).map((a: any) => {
        const def = AMENITIES.find((x) => x.key === a.key)!;
        const status = a.disputed ? 'Disputed' : a.status === 'working' ? (a.stale ? 'Not recently confirmed' : 'Working') : a.status === 'not_working' ? 'Not working' : 'Not available';
        return <li key={a.key}><Card className={cn('p-4', a.stale && a.status === 'working' && 'opacity-70')}>
          <div className="flex items-center justify-between gap-2"><AmenityIcon k={a.key} live={a.live} stale={a.stale} disputed={a.disputed} label={def.label} size="md" /><Badge tone={a.disputed ? 'warn' : a.live ? 'ok' : a.status === 'working' ? 'neutral' : 'bad'}>{status}</Badge></div>
          <p className="mt-2 text-xs text-mute">{tierLabel(a.source)}{a.confirmedAt ? ` · last confirmed ${a.ago}` : ''}</p>
          {def.confirmable && canVote && <div className="mt-3 flex items-center gap-2"><span className="text-sm font-semibold">{a.key === 'toilet' ? 'Toilet usable?' : `${def.label}?`}</span><Button size="sm" v="ghost" onClick={() => vote(a.key, true)} aria-label={`Yes, ${def.label}`} data-testid={`vote-${a.key}-yes`}><ThumbsUp className="h-4 w-4" aria-hidden />Yes</Button><Button size="sm" v="ghost" onClick={() => vote(a.key, false)} aria-label={`No, ${def.label}`} data-testid={`vote-${a.key}-no`}><ThumbsDown className="h-4 w-4" aria-hidden />No</Button></div>}
        </Card></li>; })}</ul>
      {msg.map((m, i) => <Notice key={i} tone={m.tone}>{amLabel(m.k)}: {m.text}</Notice>)}
    </div>
  );
}

const TIER: Record<string, [string, 'neutral' | 'info' | 'ok']> = { declared: ['Declared', 'neutral'], confirmed: ['Confirmed', 'info'], evidence: ['Evidence on file', 'ok'] };
export function PeopleSection({ d }: { d: any }) {
  return <ul className="grid gap-3 sm:grid-cols-2">{PEOPLE_KEYS.map((k) => { const p = d.people.find((x: any) => x.key === k.key); if (!p) return null; const [lab, tone] = TIER[p.tier] ?? TIER.declared; return (
    <li key={k.key}><Card className="p-4"><div className="text-sm font-semibold text-mute">{k.label}</div><div className="my-1 text-lg font-bold">{p.value}</div><Badge tone={tone}>{lab}</Badge></Card></li>); })}</ul>;
}

export function CommunitySection({ d }: { d: any }) {
  return <div className="space-y-3">
    <Card className="p-4"><h3 className="mb-2 font-bold">Latest customer confirmations</h3>{d.community.confirmations.length ? <ul className="space-y-1 text-sm">{d.community.confirmations.map((c: any, i: number) => <li key={i} className="flex items-center gap-2">{c.yes ? <Check className="h-4 w-4 text-ok" aria-hidden /> : <XIcon className="h-4 w-4 text-bad" aria-hidden />}{amLabel(c.key)}: {c.yes ? 'usable' : 'not usable'} <span className="text-mute">· {c.ago}</span></li>)}</ul> : <p className="text-sm text-mute">No confirmations yet. Be the first.</p>}<p className="mt-2 text-xs text-mute">Customers are never named.</p></Card>
    <Card className="p-4 text-sm"><b>{d.community.openReports}</b> report{d.community.openReports === 1 ? '' : 's'} in the last 7 days · <b>{d.community.reports30d}</b> in 30 days. Reports are gentle signals to the dealer and a reviewing officer, not accusations.</Card>
  </div>;
}
export function OffersSection({ d }: { d: any }) {
  return d.offers.length ? <ul className="grid gap-3 sm:grid-cols-2">{d.offers.map((o: any) => <li key={o.id}><Card className="p-4"><Badge tone="info">Sample offer</Badge><h3 className="mt-2 font-bold">{o.title}</h3><p className="text-sm text-mute">{o.detail}</p>{o.validTo && <p className="mt-1 text-xs text-mute">Until {o.validTo}</p>}</Card></li>)}</ul> : <Card className="p-4 text-mute">No offers at this outlet right now.</Card>;
}
export const OutletHeader = ({ d }: { d: any }) => (
  <div className="mb-4"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold md:text-3xl">{d.outlet.name}</h1><Badge tone="info" icon={false}>Sample outlet</Badge></div>
    <p className="text-mute">{d.outlet.address}, {d.outlet.city} {d.outlet.pin} · <span className="num">{d.outlet.code}</span></p>
    <div className="mt-2 flex flex-wrap gap-2">{d.outlet.outOfService ? <Badge tone="warn">Out of service</Badge> : <Badge tone={d.outlet.open ? 'ok' : 'neutral'}>{d.outlet.open ? 'Open now' : 'Closed now'}{d.outlet.open24 ? ' · 24x7' : ` · ${d.outlet.opensAt}–${d.outlet.closesAt}`}</Badge>}<LevelBadge level={d.proof.level} date={d.proof.date} /></div></div>
);
void Link;
