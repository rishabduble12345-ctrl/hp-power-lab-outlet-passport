'use client';
import { useState } from 'react';
import { api, useApi } from '@/lib/api';
import { Badge, Card, Container, ErrorBox, Notice, PageTitle, Select, SkeletonCards, Switch } from '@/components/ui';
import { amLabel } from '@/components/amenities';
import { ago } from '@/lib/dates';
import { SOURCE_TIER, FUEL_LABEL } from '@/lib/constants';

export default function Page() {
  const { data: d, error, reload } = useApi<any>('dealer/status'); const { data: me } = useApi<any>('dealer/me');
  const [hours, setHours] = useState('12'); const [msg, setMsg] = useState('');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!d) return <Container><SkeletonCards n={3} /></Container>;
  const set = async (kind: string, key: string, on: boolean) => { try { await api('dealer/status', { body: { kind, key, on, hours: Number(hours) } }); setMsg(`Saved. Auto-expires in ${hours} h unless you update it.`); reload(); } catch (e: any) { setMsg(e.message); } };
  const fuels = ['petrol', 'diesel', 'cng'];
  return <Container className="space-y-5">
    <PageTitle title="Live status" sub="Toggles expire by themselves, so customers never see stale claims." right={<label className="text-sm font-semibold">Auto-expire after <Select value={hours} onChange={(e) => setHours(e.target.value)} aria-label="Auto-expire hours">{[2, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{h} h</option>)}</Select></label>} />
    {msg && <Notice>{msg}</Notice>}
    <section aria-labelledby="am"><h2 id="am" className="mb-2 text-lg font-bold">Amenities: declared vs customer-confirmed</h2><div className="grid gap-3 sm:grid-cols-2">{d.amenities.map((a: any) => { const on = a.declared === 'yes' && a.status === 'working' ; const gap = a.customers.no > 0 && on || a.customers.yes > 0 && !on;
      return <Card key={a.key} className="space-y-2 p-4"><div className="flex items-center justify-between"><h3 className="font-bold">{amLabel(a.key)}</h3><Switch label={amLabel(a.key)} checked={on} onChange={(v) => set('amenity', a.key, v)} /></div>
        <div className="text-sm text-mute">You declare: <b>{a.declared === 'yes' ? 'working' : 'not available'}</b> · {SOURCE_TIER[a.source]}{a.confirmedAt ? ` · ${ago(a.confirmedAt)}` : ''}{a.expiresAt ? ` · expires ${new Date(a.expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : ''}</div>
        <div className="flex flex-wrap gap-1"><Badge tone="neutral" icon={false}>Customers (24 h): {a.customers.yes} yes · {a.customers.no} no</Badge>{a.disputed && <Badge tone="warn">Disputed</Badge>}{gap && <Badge tone="warn">Gap between declared and customers</Badge>}</div></Card>; })}</div></section>
    <section aria-labelledby="fu"><h2 id="fu" className="mb-2 text-lg font-bold">Fuel availability</h2><div className="grid gap-3 sm:grid-cols-3">{fuels.map((f) => { const t = d.fuels.find((x: any) => x.key === `fuel:${f}`); const on = !t || t.value === 'available' || (t.expiresAt && new Date(t.expiresAt) < new Date()); return <Card key={f} className="flex items-center justify-between p-4"><span className="font-bold">{FUEL_LABEL[f]}</span><Switch label={`${FUEL_LABEL[f]} available`} checked={!!on} onChange={(v) => set('fuel', f, v)} /></Card>; })}</div></section>
    {d.chargers.length > 0 && <section aria-labelledby="ch"><h2 id="ch" className="mb-2 text-lg font-bold">Chargers</h2><div className="grid gap-3 sm:grid-cols-3">{d.chargers.map((c: any) => <Card key={c.id} className="space-y-2 p-4"><div className="flex items-center justify-between"><span className="font-bold">{c.label}</span><Switch label={`${c.label} shown available`} checked={c.declaredAvailable} onChange={(v) => set('charger', c.id, v)} /></div>{c.reportedDeadAt && c.declaredAvailable && <Badge tone="bad">Customers report it dead {ago(c.reportedDeadAt)}</Badge>}{c.fault && <Badge tone="bad">Fault logged at daily close</Badge>}</Card>)}</div></section>}
    <p className="text-xs text-mute">{me?.outlet?.name}</p>
  </Container>;
}
