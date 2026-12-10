'use client';
import Link from 'next/link';
import { api, useApi } from '@/lib/api';
import { Button, Card, Container, ErrorBox, PageTitle, SkeletonCards, Badge } from '@/components/ui';
import { ago } from '@/lib/dates';

export default function Page() {
  const { data, error, loading, reload } = useApi<any>('notifications');
  if (error) return <Container><PageTitle title="Inbox" /><ErrorBox error={error} /><Link href="/login" className="mt-3 inline-block font-semibold text-link underline">Sign in</Link></Container>;
  return <Container className="max-w-2xl"><PageTitle title="Inbox" right={<Button v="ghost" size="sm" onClick={async () => { await api('notifications/read', { body: {} }); reload(); }}>Mark all read</Button>} />
    {loading || !data ? <SkeletonCards /> : data.notifications.length === 0 ? <Card className="p-5 text-mute">Nothing here yet.</Card> : <ul className="space-y-3">{data.notifications.map((n: any) => <li key={n.id}><Card className="p-4"><div className="flex items-center justify-between gap-2"><h2 className="font-bold">{n.title}</h2>{!n.read && <Badge tone="info">New</Badge>}</div><p className="mt-1 text-sm">{n.body}</p><p className="mt-1 text-xs text-mute">{ago(n.createdAt)}</p></Card></li>)}</ul>}
  </Container>;
}
