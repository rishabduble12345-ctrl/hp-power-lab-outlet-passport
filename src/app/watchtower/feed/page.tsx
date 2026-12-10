'use client';
import { useApi } from '@/lib/api';
import { Badge, Card, Container, ErrorBox, PageTitle, SkeletonCards } from '@/components/ui';

export default function Page() {
  const { data, error } = useApi<any>('watchtower/feed');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={3} /></Container>;
  return <Container className="space-y-4"><PageTitle title="Feed health" sub={`An outlet qualifies for System-recorded with data on ${data.rule}.`} />
    <Card className="flex flex-wrap items-center gap-6 p-5"><div><div className="num text-4xl font-extrabold text-link">{data.qualified}<span className="text-xl text-mute"> / {data.total}</span></div><div className="text-sm text-mute">outlets qualified</div></div><div className="h-3 min-w-[200px] flex-1 rounded-full bg-surface2" role="progressbar" aria-valuenow={data.qualified} aria-valuemax={data.total} aria-label="Qualified outlets"><div className="h-3 rounded-full bg-brand" style={{ width: `${(data.qualified / data.total) * 100}%` }} /></div></Card>
    <Card className="overflow-x-auto p-0"><table className="w-full text-sm"><caption className="sr-only">Feed health per outlet</caption><thead className="bg-surface2 text-left"><tr><th className="p-3">Outlet</th><th>City</th><th className="num">Days of 30</th><th>Qualified</th><th>Feed</th></tr></thead><tbody>{data.rows.map((r: any) => <tr key={r.code} className="border-t border-line"><td className="p-3 font-semibold">{r.name} <span className="text-mute">{r.code}</span></td><td>{r.city}</td><td className="num">{r.days}</td><td>{r.qualified ? <Badge tone="ok">Qualified</Badge> : <Badge tone="warn">Not yet</Badge>}</td><td>{r.status === 'silent' ? <Badge tone="bad">Silent {r.silentDays} days</Badge> : r.status === 'no feed' ? <Badge tone="neutral">No feed</Badge> : <Badge tone="ok">Live</Badge>}</td></tr>)}</tbody></table></Card></Container>;
}
