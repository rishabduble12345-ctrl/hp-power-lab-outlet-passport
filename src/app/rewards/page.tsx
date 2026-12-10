'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Copy } from 'lucide-react';
import { api, useApi, useMe } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Notice, PageTitle, SkeletonCards } from '@/components/ui';

export default function Page() {
  const { data, loading } = useApi<any>('vouchers'); const { user } = useMe(); const { data: pp, reload } = useApi<any>(user ? 'passport' : null, [user?.id]);
  const { data: mine, reload: reloadMine } = useApi<any>(user ? 'redemptions' : null, [user?.id]);
  const [got, setGot] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const redeem = async (id: string) => { setBusy(id); setErr(''); try { setGot(await api('redeem', { body: { voucherId: id } })); reload(); reloadMine(); } catch (e: any) { setErr(e.message); } finally { setBusy(''); } };
  return <Container>
    <PageTitle title="Rewards" sub="Sample rewards. Points have no cash value and cannot be exchanged for money." right={user && pp ? <Badge tone="info" icon={false}><span className="num text-base">{pp.balance} points</span></Badge> : <Link href="/login?next=/rewards"><Button size="sm">Sign in to redeem</Button></Link>} />
    <Card className="mb-5 p-4 text-sm"><b>How you earn:</b> 50 points for signing up, 20 for each valid bill (one per outlet per day, with a monthly cap), 5 for each amenity confirmation, 10 for a report that is accepted.</Card>
    {err && <div className="mb-3"><ErrorBox error={err} /></div>}
    {got && <Card className="mb-5 space-y-2 border-2 border-signal p-5 text-center" data-testid="voucher-code"><Badge tone="warn" icon={false}>Sample reward</Badge><h2 className="text-xl font-extrabold">{got.voucher.title}</h2><p className="text-mute">{got.voucher.brand}</p><div className="num mx-auto w-fit rounded-xl border-2 border-dashed border-ink px-6 py-3 text-3xl font-extrabold tracking-widest">{got.code}</div><Button v="ghost" size="sm" onClick={() => navigator.clipboard?.writeText(got.code)}><Copy className="h-4 w-4" aria-hidden />Copy code</Button><p className="text-xs text-mute">This is a sample code and cannot be used anywhere. New balance: {got.balance} points.</p></Card>}
    {mine?.redemptions?.length > 0 && <Card className="mb-5 p-4"><h2 className="mb-2 font-bold">My vouchers</h2><ul className="divide-y divide-line text-sm">{mine.redemptions.map((r: any) => <li key={r.id} className="flex justify-between py-2"><span>{r.title} <span className="text-mute">({r.brand})</span></span><span className="num font-bold">{r.code}</span></li>)}</ul></Card>}
    {loading || !data ? <SkeletonCards n={4} /> : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.vouchers.map((v: any) => { const can = pp && pp.balance >= v.cost; return <li key={v.id}><Card className="flex h-full flex-col p-4"><Badge tone="warn" icon={false} className="w-fit">Sample reward</Badge><h3 className="mt-2 font-bold">{v.title}</h3><p className="text-sm text-mute">{v.brand}</p><div className="mt-auto flex items-center justify-between pt-3"><span className="num text-xl font-extrabold">{v.cost} pts</span><Button size="sm" disabled={!user || !can || !v.inStock || !!busy} loading={busy === v.id} onClick={() => redeem(v.id)} data-testid={`redeem-${v.id}`}>{!v.inStock ? 'Out of stock' : !user ? 'Sign in' : !pp ? '…' : can ? 'Redeem' : `Need ${v.cost - pp.balance} more`}</Button></div></Card></li>; })}</ul>}
    <Notice className="mt-5">{data?.note ?? 'Sample rewards.'}</Notice>
  </Container>;
}
