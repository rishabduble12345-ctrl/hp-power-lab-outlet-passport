'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, useApi } from '@/lib/api';
import { Button, Card, Container, ErrorBox, Input, Label, Notice, PageTitle, SkeletonCards } from '@/components/ui';

export default function Page() {
  const { data, error, reload } = useApi<any>('dealer/offers'); const [f, setF] = useState({ title: '', detail: '', validTo: '' }); const [msg, setMsg] = useState('');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={2} /></Container>;
  return <Container className="max-w-2xl space-y-4"><PageTitle title="Offers" sub="Shown on your outlet profile under Offers. Keep them plain and dated." />
    <Card className="space-y-3 p-4"><div><Label htmlFor="ot">Title</Label><Input id="ot" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} /></div><div><Label htmlFor="od">Details</Label><Input id="od" value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} maxLength={240} /></div><div><Label htmlFor="ov">Valid until</Label><Input id="ov" type="date" value={f.validTo} onChange={(e) => setF({ ...f, validTo: e.target.value })} /></div>
      {msg && <Notice>{msg}</Notice>}<Button onClick={async () => { try { await api('dealer/offers', { body: { title: f.title, detail: f.detail, validTo: f.validTo || undefined } }); setF({ title: '', detail: '', validTo: '' }); setMsg('Offer added.'); reload(); } catch (e: any) { setMsg(e.message); } }}>Add offer</Button></Card>
    <ul className="space-y-2">{data.offers.map((o: any) => <li key={o.id}><Card className="flex items-center justify-between gap-3 p-4"><div><div className="font-bold">{o.title}</div><div className="text-sm text-mute">{o.detail}{o.validTo ? ` · until ${o.validTo}` : ''}</div></div><Button v="ghost" size="sm" aria-label={`Delete ${o.title}`} onClick={async () => { await api(`dealer/offers/${o.id}`, { method: 'DELETE' }); reload(); }}><Trash2 className="h-4 w-4" aria-hidden /></Button></Card></li>)}</ul></Container>;
}
