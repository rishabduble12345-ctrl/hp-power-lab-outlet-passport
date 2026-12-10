'use client';
import Link from 'next/link';
import { Flame, Gift } from 'lucide-react';
import { useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, PageTitle, Skeleton, SkeletonCards } from '@/components/ui';
import { Stamp } from '@/components/passport';
import { ago } from '@/lib/dates';

const TIERCOL: Record<string, string> = { Bronze: 'bg-[#a0673a]', Silver: 'bg-[#8b95a3]', Gold: 'bg-[#c9971c]' };
export default function Page() {
  const { data, error, loading } = useApi<any>('passport');
  if (error) return <Container><PageTitle title="My Passport" /><ErrorBox error={error} /><Link href="/login?next=/passport"><Button className="mt-3">Sign in</Button></Link></Container>;
  if (loading || !data) return <Container><SkeletonCards n={2} /></Container>;
  const pct = data.next ? Math.min(100, Math.round((data.earned / (data.earned + data.next.need)) * 100)) : 100;
  return <Container className="space-y-5">
    <PageTitle title="My Passport" sub="One dated stamp per outlet visit with a saved bill." right={<Link href="/rewards"><Button><Gift className="h-4 w-4" aria-hidden />Rewards</Button></Link>} />
    <div className="passport shadow-soft">
      <div className="grid gap-4 p-5 sm:grid-cols-3"><div><div className="text-xs font-bold uppercase tracking-widest text-signal">Points balance</div><div className="num text-5xl font-extrabold" data-testid="balance">{data.balance}</div><div className="text-xs text-mute">Sample points · no cash value</div></div>
        <div><div className="text-xs font-bold uppercase tracking-widest text-mute">Tier</div><div className="mt-1 flex items-center gap-2"><span className={`inline-block h-8 w-8 rounded-full ${TIERCOL[data.tier]}`} aria-hidden /><span className="text-2xl font-extrabold">{data.tier}</span></div><div className="mt-2 h-2 rounded-full bg-surface2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next tier"><div className="h-2 rounded-full bg-brand" style={{ width: pct + '%' }} /></div><div className="mt-1 text-xs text-mute">{data.next ? `${data.next.need} more points to ${data.next.name}` : 'Top tier reached'}</div></div>
        <div><div className="text-xs font-bold uppercase tracking-widest text-mute">Streak</div><div className="mt-1 flex items-center gap-2 text-3xl font-extrabold"><Flame className="h-7 w-7 text-signal" aria-hidden /><span className="num">{data.streak}</span><span className="text-base font-semibold text-mute">day{data.streak === 1 ? '' : 's'}</span></div><div className="mt-1 text-xs text-mute">Bills this month: {data.billPointsThisMonth}/{data.cap} points</div></div></div>
      <div className="perf" />
      <div className="p-5"><h2 className="mb-3 font-bold">Stamps</h2>{data.stamps.length ? <ul className="flex flex-wrap gap-4">{data.stamps.map((s: any, i: number) => <li key={s.id} className="text-center"><Stamp date={s.date} label={s.code} sub={s.city} size={96} rotate={((i * 7) % 20) - 10} tone={i % 3 === 0 ? 'red' : 'blue'} /><div className="max-w-[96px] truncate text-xs text-mute">{s.name}</div></li>)}</ul> : <p className="text-mute">No stamps yet. Upload a bill at a pump to collect your first one.</p>}</div>
    </div>
    <Card className="p-5"><h2 className="mb-3 font-bold">Points ledger</h2><p className="mb-2 text-xs text-mute">Every entry is permanent. Corrections are new entries, never edits.</p>
      <ul className="divide-y divide-line">{data.ledger.map((e: any) => <li key={e.id} className="flex items-center justify-between py-2 text-sm"><span className="capitalize">{e.reason}<span className="ml-2 text-xs text-mute">{ago(e.at)}</span></span><span className={`num font-bold ${e.amount > 0 ? 'text-ok' : 'text-bad'}`}>{e.amount > 0 ? '+' : ''}{e.amount}</span></li>)}</ul></Card>
  </Container>;
}
void Badge; void Skeleton;
