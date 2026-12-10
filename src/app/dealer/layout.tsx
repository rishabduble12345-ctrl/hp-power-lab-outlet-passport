'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { api, useMe } from '@/lib/api';
import { Button, Card, Container, Input, Label, Notice, cn, Skeleton } from '@/components/ui';

const NAV = [['/dealer', 'Home'], ['/dealer/close', 'Daily close'], ['/dealer/proof', 'Proof'], ['/dealer/status', 'Live status'], ['/dealer/inbox', 'Inbox'], ['/dealer/offers', 'Offers'], ['/dealer/posters', 'QR posters']];
export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, loading, reload } = useMe(); const path = usePathname();
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (loading) return <Container><Skeleton className="h-40" /></Container>;
  if (!user) return <Container className="max-w-xl space-y-3"><h1 className="text-2xl font-extrabold">Dealer portal</h1><Notice>Sign in to continue. In the concept environment use &ldquo;Try the demo → Dealer&rdquo; in the header.</Notice><Link href="/login?next=/dealer"><Button>Sign in</Button></Link></Container>;
  if (user.role !== 'dealer' && user.role !== 'admin') return <Container className="max-w-xl"><Card className="space-y-3 p-5"><h1 className="text-2xl font-extrabold">Claim your outlet</h1><p className="text-mute">Enter the invite code HP sent you. Demo codes: <b className="num">DEMO-OWNER-DEL07</b> (owner of Delhi outlet 07).</p>
    <div><Label htmlFor="inv">Invite code</Label><Input id="inv" data-testid="invite" value={code} onChange={(e) => setCode(e.target.value)} placeholder="DEMO-OWNER-DEL07" /></div>{err && <Notice tone="bad">{err}</Notice>}
    <Button loading={busy} onClick={async () => { setBusy(true); setErr(''); try { await api('dealer/onboard', { body: { code } }); reload(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }}>Claim outlet</Button></Card></Container>;
  return <div>
    <div className="border-b border-line bg-surface"><div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2" role="navigation" aria-label="Dealer sections">{NAV.map(([h, l]) => <Link key={h} href={h} className={cn('min-h-touch shrink-0 rounded-lg px-4 py-3 text-sm font-semibold', path === h ? 'bg-brand text-white' : 'hover:bg-surface2')}>{l}</Link>)}</div></div>
    {children}</div>;
}
