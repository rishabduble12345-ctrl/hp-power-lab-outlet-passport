'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Dices, RefreshCw } from 'lucide-react';
import { api, useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Input, Notice, PageTitle, Select, SkeletonCards } from '@/components/ui';
import { BAND_LABEL, REGIONS } from '@/lib/constants';
import { claimLabel, type Level } from '@/lib/claims';
import { addDays, todayIST, ago } from '@/lib/dates';
import { AgentBox } from '@/components/agentbox';

const TONE: Record<string, any> = { red: 'bad', amber: 'warn', green: 'ok', none: 'neutral' };
const STATUS: Record<string, string> = { open: 'Open: needs review', reviewed: 'Reviewed', visit_assigned: 'Visit assigned', closed: 'Closed', dismissed: 'Dismissed' };
export default function Page() {
  const [f, setF] = useState({ region: '', band: '', level: '', status: 'active' });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, error, loading, reload } = useApi<any>(`watchtower/queue?${qs}`, [qs]); const [msg, setMsg] = useState(''); const [dates, setDates] = useState<Record<string, string>>({});
  const { data: reqs, reload: reloadReqs } = useApi<any>('watchtower/requests');
  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok); reload(); } catch (e: any) { setMsg(e.message); } };
  return <Container className="space-y-4">
    <PageTitle title="Where to look first" sub="Ranked, explained, and always reviewed by a named officer." right={<div className="flex gap-2"><Button v="outline" size="sm" onClick={() => act(() => api('watchtower/refresh', { body: {} }), 'Ranking refreshed. Inputs are stored for audit.')}><RefreshCw className="h-4 w-4" aria-hidden />Refresh ranking</Button><Button v="outline" size="sm" onClick={() => act(async () => { const r = await api('watchtower/random', { body: {} }); setMsg(`Random visits added: ${r.created.join(', ') || 'none'}. ${r.share}.`); }, '')} data-testid="random-visits"><Dices className="h-4 w-4" aria-hidden />Random-visit generator</Button></div>} />
    <Card className="flex flex-wrap gap-3 p-3"><Select aria-label="Region" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}><option value="">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</Select><Select aria-label="Band" value={f.band} onChange={(e) => setF({ ...f, band: e.target.value })}><option value="">All bands</option>{Object.entries(BAND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Select aria-label="Level" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">All levels</option>{[0, 1, 2, 3, 4].map((l) => <option key={l} value={l}>{l}: {claimLabel(l as Level)}</option>)}</Select><Select aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="active">Active</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Card>
    {msg && <Notice>{msg}</Notice>}
    <AgentBox title="Queue summary" hint="A short read-out of the queue for the officer on duty. It cannot change levels, create penalties or close alerts." label="Summarise the queue" path="watchtower/analyst" body={{}} testid="analyst" />
    {reqs?.requests?.length > 0 && <Card className="space-y-2 p-4"><h2 className="font-bold">Independent checks requested by dealers</h2>{reqs.requests.map((r: any) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span><b>{r.name}</b> {r.code} · asked {ago(r.createdAt)}</span><Button size="sm" v="outline" onClick={() => act(() => api(`watchtower/requests/${r.id}/assign`, { body: { date: addDays(todayIST(), 3) } }).then(reloadReqs), 'Visit assigned from the request.')}>Assign a visit</Button></div>)}</Card>}
    {error && <ErrorBox error={error} />}
    {loading && !data ? <SkeletonCards n={4} /> : <ol className="space-y-3">{data?.alerts.map((a: any, i: number) => <li key={a.id}><Card className="space-y-3 p-4" data-testid="alert"><div className="flex flex-wrap items-start justify-between gap-2"><div><div className="flex items-center gap-2"><span className="num text-2xl font-extrabold text-link">#{i + 1}</span><Link href={`/watchtower/outlet/${a.code}`} className="text-lg font-bold underline">{a.name}</Link><span className="text-sm text-mute">{a.code} · {a.city}</span></div>
      <div className="mt-1 flex flex-wrap gap-1"><Badge tone={TONE[a.band]}>{BAND_LABEL[a.band]} band</Badge><Badge tone="info" icon={false}>Level {a.level}: {a.levelLabel}</Badge><Badge tone="neutral" icon={false}>{STATUS[a.status] ?? a.status}</Badge>{a.reviewedBy && <Badge tone="neutral" icon={false}>Reviewed by {a.reviewedBy}</Badge>}<Badge tone="neutral" icon={false}>Raised {ago(a.createdAt)}</Badge></div></div><div className="text-right text-xs text-mute">Rank value <b className="num text-base text-ink">{a.score}</b></div></div>
      <p className="rounded-xl bg-surface2 p-3 text-sm"><b>Why:</b> {a.reasons.join('; ')}.</p>
      <div className="flex flex-wrap items-center gap-2">
        {a.status === 'open' && <><Button size="sm" data-testid="accept-alert" onClick={() => act(() => api(`watchtower/alerts/${a.id}/review`, { body: { decision: 'accept' } }), 'Reviewed. You can now assign a visit.')}>Review: worth a visit</Button><Button size="sm" v="ghost" onClick={() => act(() => api(`watchtower/alerts/${a.id}/review`, { body: { decision: 'dismiss', note: 'Dismissed by officer' } }), 'Dismissed with an audit entry.')}>Dismiss</Button></>}
        {a.status === 'reviewed' && <><Input type="date" aria-label="Visit date" className="max-w-[170px]" min={todayIST()} value={dates[a.id] ?? addDays(todayIST(), 2)} onChange={(e) => setDates({ ...dates, [a.id]: e.target.value })} /><Button size="sm" data-testid="assign-visit" onClick={() => act(() => api(`watchtower/alerts/${a.id}/assign`, { body: { date: dates[a.id] ?? addDays(todayIST(), 2) } }), 'Visit assigned. Open Visits to work it.')}>Assign visit</Button></>}
        <BriefButton alertId={a.id} />
        {a.status === 'visit_assigned' && <Link href="/watchtower/visits"><Button size="sm" v="outline">Open the visit</Button></Link>}</div></Card></li>)}
      {data && data.alerts.length === 0 && <Card className="p-6 text-center text-mute">No alerts match these filters.</Card>}</ol>}
  </Container>;
}

function BriefButton({ alertId }: { alertId: string }) {
  const [open, setOpen] = useState(false);
  return open ? <div className="w-full"><AgentBox title="Visit brief" hint="Draft for the named officer. Edit freely." label="Draft again" path="watchtower/analyst" body={{ alertId }} /></div> : <Button size="sm" v="ghost" onClick={() => setOpen(true)}>Draft visit brief</Button>;
}
