'use client';
import { Printer } from 'lucide-react';
import { useApi } from '@/lib/api';
import { Button, Card, Container, ErrorBox, PageTitle, SkeletonCards } from '@/components/ui';

export default function Page() {
  const { data, error } = useApi<any>('dealer/proof');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={2} /></Container>;
  const pumps: number[] = data.nozzles.map((n: any) => n.number);
  const link = (kind: string, pump?: number) => `/api/dealer/poster?kind=${kind}${pump ? `&pump=${pump}` : ''}`;
  return <Container className="max-w-2xl space-y-4"><PageTitle title="Printable QR posters" sub="Each QR opens this outlet's passport page. Pump QRs also highlight that pump." />
    <Card className="space-y-3 p-5"><h2 className="font-bold">Outlet</h2><div className="flex flex-wrap gap-2"><a href={link('poster')} target="_blank" rel="noreferrer"><Button><Printer className="h-4 w-4" aria-hidden />A4 poster (PDF)</Button></a><a href={link('tent')} target="_blank" rel="noreferrer"><Button v="outline"><Printer className="h-4 w-4" aria-hidden />Table-tent (PDF)</Button></a></div></Card>
    <Card className="space-y-3 p-5"><h2 className="font-bold">Per pump</h2><ul className="grid gap-2 sm:grid-cols-2">{pumps.map((p) => <li key={p} className="flex items-center justify-between rounded-xl bg-surface2 p-3"><span className="font-semibold">Pump {p}</span><span className="flex gap-1"><a href={link('poster', p)} target="_blank" rel="noreferrer"><Button size="sm" v="ghost">Poster</Button></a><a href={link('tent', p)} target="_blank" rel="noreferrer"><Button size="sm" v="ghost">Tent</Button></a></span></li>)}</ul></Card></Container>;
}
