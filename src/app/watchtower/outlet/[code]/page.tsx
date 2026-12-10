'use client';
import { use } from 'react';
import { useApi } from '@/lib/api';
import { Badge, Card, Container, ErrorBox, PageTitle, SkeletonCards } from '@/components/ui';
import { BandChart } from '@/components/bandchart';
import { BAND_LABEL, FUEL_LABEL } from '@/lib/constants';
import { claimSentence, type Level } from '@/lib/claims';
import { ago, stamp } from '@/lib/dates';

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params); const { data, error } = useApi<any>(`watchtower/outlet/${code}`);
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={3} /></Container>;
  const i = data.inputs;
  return <Container className="space-y-4"><PageTitle title={data.outlet.name} sub={`${data.outlet.code} · ${data.outlet.city} · Internal drill-down`} />
    <div className="grid gap-4 md:grid-cols-2">{data.nozzles.map((n: any) => <Card key={n.id} className="space-y-2 p-4"><div className="flex justify-between"><h2 className="font-bold">Pump {n.number} · {FUEL_LABEL[n.fuel]}</h2><Badge tone={n.band === 'red' ? 'bad' : n.band === 'amber' ? 'warn' : n.band === 'green' ? 'ok' : 'neutral'}>{BAND_LABEL[n.band]} band</Badge></div><p className="text-sm">{claimSentence(n.number, n.level as Level, n.date)}</p><BandChart history={n.history ?? []} /></Card>)}</div>
    <Card className="p-4"><h2 className="mb-2 font-bold">Ranking inputs (stored for audit)</h2><dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">{Object.entries(i).map(([k, v]) => <div key={k} className="flex justify-between gap-2 border-b border-line py-1"><dt className="text-mute">{k}</dt><dd className="num font-semibold">{v === null ? '–' : typeof v === 'number' ? Math.round(v * 10) / 10 : String(v)}</dd></div>)}</dl></Card>
    <Card className="p-4"><h2 className="mb-2 font-bold">Timeline</h2><ul className="space-y-2 text-sm">{data.timeline.map((t: any, k: number) => <li key={k} className="flex gap-3"><span className="w-28 shrink-0 text-xs text-mute">{stamp(t.at)}<br />{ago(t.at)}</span><span><Badge tone="neutral" icon={false}>{t.kind}</Badge> {t.text}</span></li>)}{data.timeline.length === 0 && <li className="text-mute">No events yet.</li>}</ul></Card></Container>;
}
