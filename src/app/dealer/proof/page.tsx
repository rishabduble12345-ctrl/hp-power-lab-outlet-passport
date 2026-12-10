'use client';
import { useState } from 'react';
import { api, useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Notice, PageTitle, SkeletonCards, Switch } from '@/components/ui';
import { BandChart } from '@/components/bandchart';
import { Ladder } from '@/components/passport';
import { BAND_RULES } from '@/lib/rules';
import { BAND_LABEL, FUEL_LABEL } from '@/lib/constants';
import { claimSentence, type Level } from '@/lib/claims';
import { AgentBox } from '@/components/agentbox';

const BAND_TONE: Record<string, any> = { green: 'ok', amber: 'warn', red: 'bad', none: 'neutral' };
export default function Page() {
  const { data: d, error, reload } = useApi<any>('dealer/proof'); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!d) return <Container><SkeletonCards n={3} /></Container>;
  const act = async (f: () => Promise<any>, ok: string) => { setBusy(true); try { await f(); setMsg(ok); reload(); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } };
  return <Container className="space-y-5">
    <PageTitle title="Proof dashboard" sub="What customers see for each nozzle, and what is needed for the next level." />
    <Ladder level={d.level} nozzleLevels={d.nozzles} />
    {msg && <Notice>{msg}</Notice>}
    <AgentBox title="Ask the copilot" hint="Plain-words help: why each nozzle has its band and what to do next. It drafts only; nothing is sent or changed." label="Explain my bands" path="dealer/copilot" body={{ question: 'Explain my bands' }} testid="copilot" />
    <div className="grid gap-4 md:grid-cols-2">{d.nozzles.map((n: any) => <Card key={n.id} className="space-y-3 p-4" data-testid={`nozzle-${n.number}`}>
      <div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-bold">Pump {n.number} · {FUEL_LABEL[n.fuel]}</h2><p className="text-sm">{claimSentence(n.number, n.level as Level, n.date)}</p></div><Badge tone={BAND_TONE[n.band]}>{BAND_LABEL[n.band]} band</Badge></div>
      <p className="text-sm text-mute">{n.bandReason}. {n.avg3 != null && `3-day average ${Math.round(n.avg3)} ml short.`}</p>
      <BandChart history={n.history ?? []} />
      <div className="rounded-xl bg-brand-soft p-3 text-sm"><b>Next level:</b> {n.next}</div></Card>)}</div>
    <Card className="space-y-3 p-5"><h2 className="font-bold">Independent check</h2><p className="text-sm text-mute">An HP officer can visit and test your nozzles. A pass lifts them to level 3.</p>
      <Button disabled={d.checkRequested || busy} onClick={() => act(() => api('dealer/request-check', { body: {} }), 'Request sent. An officer will review it.')}>{d.checkRequested ? 'Request already open' : 'Request an independent check'}</Button></Card>
    <Card className="p-5"><h2 className="mb-2 font-bold">Certificates</h2>{d.certificates.length ? <ul className="divide-y divide-line text-sm">{d.certificates.map((c: any) => { const nz = d.nozzles.find((n: any) => n.id === c.nozzleId); return <li key={c.id} className="flex items-center justify-between py-2"><span>Pump {nz?.number} · {c.refNo} · {c.issuedOn} to {c.expiresOn}</span><Badge tone={c.status === 'approved' ? 'ok' : c.status === 'pending' ? 'info' : 'bad'}>{c.status === 'approved' ? 'Approved' : c.status === 'pending' ? 'Waiting for admin' : 'Not approved'}</Badge></li>; })}</ul> : <p className="text-sm text-mute">No certificates yet. A test centre uploads them; an admin approves.</p>}</Card>
    <Card className="flex items-center justify-between gap-4 p-5"><div><h2 className="font-bold">Out of service: self-reported</h2><p className="text-sm text-mute">Safe harbour. If the outlet cannot serve safely, switch this on. Customers see &ldquo;Out of service&rdquo;, not a fault.</p></div><Switch label="Out of service: self-reported" checked={d.outlet.outOfService} onChange={(v) => act(() => api('dealer/out-of-service', { body: { on: v } }), v ? 'Shown publicly as Out of service.' : 'Back in service.')} disabled={busy} /></Card>
    <Card className="p-5"><h2 className="mb-2 font-bold">How the bands work</h2><ul className="space-y-1 text-sm">{Object.values(BAND_RULES).map((r) => <li key={r}>• {r}</li>)}</ul><p className="mt-2 text-xs text-mute">Bands are shown to you and to HP officers only. They are not shown to customers. A band alone never fines or suspends anyone.</p></Card>
  </Container>;
}
