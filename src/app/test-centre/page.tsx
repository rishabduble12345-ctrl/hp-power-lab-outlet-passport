'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, useApi, useMe } from '@/lib/api';
import { Badge, Button, Card, Container, Input, Label, Notice, PageTitle, Select, Skeleton } from '@/components/ui';
import { FUEL_LABEL } from '@/lib/constants';
import { addDays, todayIST } from '@/lib/dates';

export default function Page() {
  const { user, loading } = useMe(); const [q, setQ] = useState(''); const { data: found } = useApi<any>(user ? `testcentre/nozzles?q=${encodeURIComponent(q)}` : null, [q]); const { data: mine, reload } = useApi<any>(user ? 'testcentre/certificates' : null);
  const [f, setF] = useState({ nozzleId: '', refNo: '', issuedOn: addDays(todayIST(), -1), expiresOn: addDays(todayIST(), 364) }); const [file, setFile] = useState<File | null>(null); const [msg, setMsg] = useState<{ t: string; tone: any } | null>(null); const [busy, setBusy] = useState(false);
  if (loading) return <Container><Skeleton className="h-40" /></Container>;
  if (!user || !['testcentre', 'admin'].includes(user.role)) return <Container className="max-w-xl space-y-3"><PageTitle title="Test centre" /><Notice tone="warn">For approved test centres. Use &ldquo;Try the demo → Test centre&rdquo; in the header, or staff sign-in.</Notice><Link href="/login"><Button>Sign in</Button></Link></Container>;
  const submit = async () => {
    setBusy(true); setMsg(null); const form = new FormData(); Object.entries(f).forEach(([k, v]) => form.append(k, v)); if (file) form.append('file', file);
    try { const r = await api('testcentre/certificates', { form }); setMsg({ t: r.message, tone: 'ok' }); setF({ ...f, refNo: '' }); setFile(null); reload(); } catch (e: any) { setMsg({ t: e.message, tone: 'bad' }); } finally { setBusy(false); }
  };
  return <Container className="grid gap-5 md:grid-cols-2"><div className="space-y-4"><PageTitle title="Upload a certificate" sub="One certificate per nozzle. It stays pending until an admin approves it." />
    <Card className="space-y-3 p-5"><div><Label htmlFor="q">Find the outlet</Label><Input id="q" placeholder="Name or code, e.g. DEL-01" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div><Label htmlFor="nz">Nozzle</Label><Select id="nz" data-testid="nozzle" className="w-full" value={f.nozzleId} onChange={(e) => setF({ ...f, nozzleId: e.target.value })}><option value="">Choose a nozzle</option>{found?.outlets.map((o: any) => <optgroup key={o.code} label={`${o.name} (${o.code})`}>{o.nozzles.map((n: any) => <option key={n.id} value={n.id}>Pump {n.number} · {FUEL_LABEL[n.fuel]}</option>)}</optgroup>)}</Select></div>
      <div><Label htmlFor="ref">Certificate reference</Label><Input id="ref" data-testid="refno" value={f.refNo} onChange={(e) => setF({ ...f, refNo: e.target.value })} placeholder="TC-2026-00001" /></div>
      <div className="grid grid-cols-2 gap-2"><div><Label htmlFor="iss">Issued on</Label><Input id="iss" type="date" value={f.issuedOn} onChange={(e) => setF({ ...f, issuedOn: e.target.value })} /></div><div><Label htmlFor="exp">Expires on</Label><Input id="exp" type="date" value={f.expiresOn} onChange={(e) => setF({ ...f, expiresOn: e.target.value })} /></div></div>
      <div><Label htmlFor="cf">Certificate file (PDF, JPEG or PNG)</Label><input id="cf" data-testid="certfile" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block min-h-touch w-full" /></div>
      {msg && <Notice tone={msg.tone}>{msg.t}</Notice>}<Button loading={busy} disabled={!f.nozzleId || !f.refNo || !file} onClick={submit} data-testid="upload-cert">Upload certificate</Button></Card></div>
    <div className="space-y-4"><PageTitle title="My uploads" /><ul className="space-y-2">{mine?.certificates.map((c: any) => <li key={c.id}><Card className="flex items-center justify-between p-4"><div><div className="font-bold">{c.outlet} · pump {c.pump}</div><div className="text-sm text-mute">{c.refNo} · {c.issuedOn} to {c.expiresOn}</div></div><Badge tone={c.status === 'approved' ? 'ok' : c.status === 'pending' ? 'info' : 'bad'}>{c.status === 'approved' ? 'Approved' : c.status === 'pending' ? 'Waiting for admin' : 'Not approved'}</Badge></Card></li>)}{mine && mine.certificates.length === 0 && <Card className="p-5 text-mute">Nothing uploaded yet.</Card>}</ul></div></Container>;
}
