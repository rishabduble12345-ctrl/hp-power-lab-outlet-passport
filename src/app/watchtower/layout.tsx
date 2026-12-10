'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMe } from '@/lib/api';
import { Badge, Button, Container, Notice, Skeleton, cn } from '@/components/ui';

const NAV = [['/watchtower', 'Ranked queue'], ['/watchtower/visits', 'Visits'], ['/watchtower/feed', 'Feed health'], ['/watchtower/kpi', 'Pilot KPIs']];
export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useMe(); const path = usePathname();
  if (loading) return <Container><Skeleton className="h-40" /></Container>;
  if (!user || !['officer', 'admin'].includes(user.role)) return <Container className="max-w-xl space-y-3"><h1 className="text-2xl font-extrabold">Watchtower <Badge tone="warn" icon={false}>Internal</Badge></h1><Notice tone="warn">This area is for HP officers. Use &ldquo;Try the demo → Officer&rdquo; in the header, or staff sign-in.</Notice><Link href="/login"><Button>Sign in</Button></Link></Container>;
  return <div>
    <div className="border-b border-line bg-brand-800 text-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2"><Badge tone="warn" icon={false} className="uppercase tracking-wider">Internal</Badge><span className="text-sm">Watchtower ranks where to look. It never fines, suspends or shames anyone, and a named officer reviews each alert.</span></div></div>
    <div className="border-b border-line bg-surface"><div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2" role="navigation" aria-label="Watchtower sections">{NAV.map(([h, l]) => <Link key={h} href={h} className={cn('min-h-touch shrink-0 rounded-lg px-4 py-3 text-sm font-semibold', path === h ? 'bg-brand text-white' : 'hover:bg-surface2')}>{l}</Link>)}</div></div>
    {children}</div>;
}
