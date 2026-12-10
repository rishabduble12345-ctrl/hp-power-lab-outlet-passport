'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, useApi } from '@/lib/api';
import { Button, Card, Container, ErrorBox, Notice, PageTitle, Skeleton } from '@/components/ui';
import { Download, Trash2 } from 'lucide-react';

export default function Page() {
  const { data, error, loading } = useApi<any>('account');
  const [confirm, setConfirm] = useState(false); const [msg, setMsg] = useState('');
  if (error) return <Container><PageTitle title="Account" /><ErrorBox error={error} /><Link href="/login" className="mt-3 inline-block font-semibold text-link underline">Sign in</Link></Container>;
  if (loading || !data) return <Container><Skeleton className="h-40" /></Container>;
  const exportData = async () => {
    const r = await fetch('/api/account/export'); const b = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-power-lab-data.json'; a.click(); setMsg('Your data file has been downloaded.');
  };
  return <Container className="max-w-2xl"><PageTitle title="Account" />
    <Card className="mb-4 space-y-2 p-5"><div><b>Name:</b> {data.user.name ?? 'Not set'}</div>{data.phone && <div><b>Phone:</b> {data.phone}</div>}{data.user.email && <div><b>Email:</b> {data.user.email}</div>}<div><b>Role:</b> {data.user.role}</div>{data.consentVersion && <div><b>Consent:</b> notice {data.consentVersion}, accepted {new Date(data.consentAt).toLocaleDateString('en-GB')}</div>}<div className="num"><b>Points:</b> {data.balance} <span className="text-mute">(no cash value)</span></div></Card>
    <Card className="mb-4 p-5"><h2 className="mb-1 font-bold">Your data</h2><p className="mb-3 text-sm text-mute">Download everything we hold about you as a file.</p><Button v="outline" onClick={exportData}><Download className="h-4 w-4" aria-hidden />Download my data</Button>{msg && <Notice tone="ok" className="mt-3">{msg}</Notice>}</Card>
    <Card className="p-5"><h2 className="mb-1 font-bold">Delete my account</h2><p className="mb-3 text-sm text-mute">Removes your phone number, bills, stamps and confirmations. Points end with the account. This cannot be undone.</p>
      {data.user.demo ? <Notice>Demo accounts cannot be deleted.</Notice> : !confirm ? <Button v="red" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden />Delete my account</Button> : <div className="flex gap-2"><Button v="red" onClick={async () => { await api('account', { method: 'DELETE' }); window.location.href = '/'; }}>Yes, delete everything</Button><Button v="ghost" onClick={() => setConfirm(false)}>Cancel</Button></div>}</Card>
  </Container>;
}
