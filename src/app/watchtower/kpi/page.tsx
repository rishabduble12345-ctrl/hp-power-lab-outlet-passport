'use client';
import { useApi } from '@/lib/api';
import { Badge, Card, Container, ErrorBox, Notice, PageTitle, SkeletonCards } from '@/components/ui';

export default function Page() {
  const { data, error } = useApi<any>('watchtower/kpi');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={3} /></Container>;
  return <Container className="space-y-4"><PageTitle title="Pilot KPI board" sub="Pass lines are set in code. Anything that cannot be measured yet says so." />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.kpis.map((k: any) => <Card key={k.key} className="space-y-2 p-5" data-testid={`kpi-${k.key}`}><div className="text-sm font-semibold text-mute">{k.label}</div><div className="num text-3xl font-extrabold">{k.value}</div><div className="flex items-center justify-between"><span className="text-xs text-mute">Pass line: {k.line}</span>{k.pass === null ? <Badge tone="neutral">Not enough data</Badge> : k.pass ? <Badge tone="ok">Passing</Badge> : <Badge tone="warn">Below line</Badge>}</div></Card>)}</div>
    <Notice>{data.notes.visits}. {data.notes.trust}</Notice></Container>;
}
