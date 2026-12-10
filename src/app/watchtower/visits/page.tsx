'use client';
import { useState } from 'react';
import { api, useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Input, Label, Notice, PageTitle, Select, SkeletonCards, Textarea } from '@/components/ui';
import { FUEL_LABEL } from '@/lib/constants';

const OUT = [['ok', 'OK: within tolerance (lifts to level 3)'], ['fix_needed', 'Fix needed'], ['recalibration', 'Recalibration'], ['escalate', 'Escalate']];
const STATUS: Record<string, string> = { assigned: 'Assigned', in_progress: 'Checklist in progress', outcome_recorded: 'Outcome recorded', closed: 'Closed' };
export default function Page() {
  const { data, error, reload } = useApi<any>('watchtower/visits'); const { data: cl } = useApi<any>('watchtower/checklist');
  const [state, setState] = useState<Record<string, any>>({}); const [msg, setMsg] = useState('');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={3} /></Container>;
  const S = (id: string) => state[id] ?? { items: {}, findings: {}, outcome: 'ok', notes: '' };
  const patch = (id: string, p: any) => setState({ ...state, [id]: { ...S(id), ...p } });
  const act = async (fn: () => Promise<any>, ok: string) => { try { const r = await fn(); setMsg(r?.resets?.length ? `${ok} Pump ${r.resets.join(', ')} reset to level 0 (more than 10 ml off).` : ok); reload(); } catch (e: any) { setMsg(e.message); } };
  return <Container className="max-w-3xl space-y-4"><PageTitle title="Visits" sub="Checklist, 5 L results, outcome, close. Every step is dated and audit-logged." />
    {msg && <Notice>{msg}</Notice>}
    {data.visits.map((v: any) => { const s = S(v.id); const open = v.status !== 'closed';
      return <Card key={v.id} className="space-y-3 p-4" data-testid="visit"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{v.name} <span className="text-sm font-normal text-mute">{v.code}</span></h2><div className="flex gap-1">{v.random && <Badge tone="info" icon={false}>Random visit</Badge>}<Badge tone={v.status === 'closed' ? 'ok' : 'neutral'}>{STATUS[v.status] ?? v.status}</Badge></div></div>
        <p className="text-sm text-mute">Scheduled {v.scheduledFor}{v.outcome ? ` · outcome: ${v.outcome.replace('_', ' ')}` : ''}</p>
        {open && !v.outcome && <>
          <fieldset><legend className="mb-1 text-sm font-bold">Checklist</legend><div className="grid gap-1">{cl?.items.map((it: string) => <label key={it} className="flex min-h-touch items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!(s.items[it] ?? v.checklist?.[it])} onChange={(e) => patch(v.id, { items: { ...s.items, [it]: e.target.checked } })} />{it}</label>)}</div><Button size="sm" v="ghost" onClick={() => act(() => api(`watchtower/visits/${v.id}/checklist`, { body: { items: { ...(v.checklist ?? {}), ...s.items } } }), 'Checklist saved.')}>Save checklist</Button></fieldset>
          <fieldset><legend className="mb-1 text-sm font-bold">5 L test result per nozzle (ml short; negative = over)</legend><div className="grid grid-cols-2 gap-2">{v.nozzles.map((n: any) => <div key={n.id}><Label htmlFor={`${v.id}-${n.id}`}>Pump {n.number} · {FUEL_LABEL[n.fuel]}</Label><Input id={`${v.id}-${n.id}`} data-testid={`finding-${n.number}`} type="number" inputMode="numeric" value={s.findings[n.id] ?? ''} onChange={(e) => patch(v.id, { findings: { ...s.findings, [n.id]: e.target.value === '' ? undefined : Number(e.target.value) } })} /></div>)}</div></fieldset>
          <div><Label htmlFor={`${v.id}-o`}>Outcome</Label><Select id={`${v.id}-o`} data-testid="outcome" className="w-full" value={s.outcome} onChange={(e) => patch(v.id, { outcome: e.target.value })}>{OUT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
          <div><Label htmlFor={`${v.id}-n`}>Notes</Label><Textarea id={`${v.id}-n`} rows={2} value={s.notes} onChange={(e) => patch(v.id, { notes: e.target.value })} /></div>
          <Button data-testid="record-outcome" onClick={() => act(() => api(`watchtower/visits/${v.id}/outcome`, { body: { outcome: s.outcome, findings: Object.fromEntries(v.nozzles.map((n: any) => [n.id, s.findings[n.id]])), notes: s.notes } }), 'Outcome recorded.')}>Record outcome</Button></>}
        {open && v.outcome && <Button data-testid="close-visit" onClick={() => act(() => api(`watchtower/visits/${v.id}/close`, { body: {} }), 'Visit closed. The alert is closed too.')}>Close visit</Button>}
      </Card>; })}
    {data.visits.length === 0 && <Card className="p-6 text-center text-mute">No visits yet. Review an alert and assign one, or generate random visits.</Card>}</Container>;
}
