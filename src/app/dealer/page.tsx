'use client';
import Link from 'next/link';
import { Clock, Flame } from 'lucide-react';
import { useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, PageTitle, SkeletonCards } from '@/components/ui';
import { REPORT_KINDS } from '@/lib/constants';

export default function Page() {
  const { data: me } = useApi<any>('dealer/me'); const { data: sheet } = useApi<any>('dealer/close-sheet'); const { data: ins, error } = useApi<any>('dealer/insights'); const { data: note } = useApi<any>('notifications');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!me || !sheet || !ins) return <Container><SkeletonCards n={3} /></Container>;
  const closed = !!sheet.today;
  return <Container className="space-y-5">
    <PageTitle title={me.outlet.name} sub={`${me.outlet.code} · ${me.dealerRole} · ${me.outlet.city}`} right={me.outlet.outOfService ? <Badge tone="warn">Out of service: self-reported</Badge> : undefined} />
    <Card className="flex flex-wrap items-center justify-between gap-4 p-5"><div><div className="flex items-center gap-2 text-lg font-bold"><Clock className="h-5 w-5 text-signal" aria-hidden />{closed ? 'Today is closed' : 'Today is not closed yet'}</div><div className="flex items-center gap-1 text-sm text-mute"><Flame className="h-4 w-4 text-signal" aria-hidden />Streak: <b className="num">{sheet.streak}</b> day{sheet.streak === 1 ? '' : 's'}</div></div><Link href="/dealer/close"><Button size="lg" data-testid="start-close">{closed ? 'View today’s close' : 'Start daily close'}</Button></Link></Card>
    <div className="grid gap-4 md:grid-cols-2"><Card className="p-5"><h2 className="mb-2 font-bold">Insights (counts only)</h2><ul className="space-y-1 text-sm"><li>Open reports: <b className="num">{ins.reportsOpen}</b></li><li>Bills saved here, last 30 days: <b className="num">{ins.billsLast30}</b></li><li>Distinct visitors with stamps, last 30 days: <b className="num">{ins.visitorsLast30}</b></li>{Object.entries(ins.reportsByKind).map(([k, n]) => <li key={k}>{REPORT_KINDS.find((r) => r.key === k)?.label ?? k}: <b className="num">{String(n)}</b></li>)}</ul><p className="mt-2 text-xs text-mute">{ins.note}</p></Card>
      <Card className="p-5"><h2 className="mb-2 font-bold">Notices</h2>{note?.notifications?.length ? <ul className="space-y-2 text-sm">{note.notifications.slice(0, 4).map((n: any) => <li key={n.id}><b>{n.title}</b><div className="text-mute">{n.body}</div></li>)}</ul> : <p className="text-sm text-mute">No notices.</p>}</Card></div>
  </Container>;
}
