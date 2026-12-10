'use client';
import { use, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import { Receipt, Flag, Search } from 'lucide-react';
import { api, useApi } from '@/lib/api';
import { Button, Card, Container, ErrorBox, SkeletonCards } from '@/components/ui';
import { OutletHeader, ProofSection } from '@/components/outletviews';
import { AmenityIcon } from '@/components/amenities';
import { FUEL_LABEL } from '@/lib/constants';
import { useTranslations } from 'next-intl';

function Landing({ code }: { code: string }) {
  const t = useTranslations('outlet'); const sp = useSearchParams(); const pump = sp.get('pump') ? Number(sp.get('pump')) : null;
  const { data: d, error, loading } = useApi<any>(`outlets/${code}`);
  useEffect(() => { api('qr/session', { body: { code } }).catch(() => {}); }, [code]);
  if (error) return <Container><ErrorBox error={error} /><Link className="mt-3 inline-block font-semibold text-link underline" href="/discover">Find another pump</Link></Container>;
  if (loading || !d) return <Container><SkeletonCards n={3} /></Container>;
  const live = d.amenities.filter((a: any) => a.live);
  return (
    <Container className="max-w-3xl space-y-5">
      <OutletHeader d={d} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Link href={`/bill?outlet=${d.outlet.code}${pump ? `&pump=${pump}` : ''}`}><Button size="lg" className="w-full" data-testid="upload-bill"><Receipt className="h-5 w-5" aria-hidden />{t('upload')}</Button></Link>
        <Link href={`/report?outlet=${d.outlet.code}&kind=short_delivery${pump ? `&pump=${pump}` : ''}`}><Button size="lg" v="outline" className="w-full"><Flag className="h-5 w-5" aria-hidden />{t('short')}</Button></Link>
        <Link href="/discover"><Button size="lg" v="ghost" className="w-full"><Search className="h-5 w-5" aria-hidden />{t('another')}</Button></Link>
      </div>
      <section aria-labelledby="proof"><h2 id="proof" className="mb-2 text-xl font-bold">What has been checked</h2><ProofSection d={d} pump={pump} /></section>
      <section aria-labelledby="pr"><h2 id="pr" className="mb-2 text-xl font-bold">Today&apos;s prices</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{d.prices.map((p: any) => <Card key={p.fuel} className="p-3"><div className="text-xs font-semibold text-mute">{FUEL_LABEL[p.fuel]}</div><div className="num text-2xl font-extrabold">₹{p.price.toFixed(2)}</div><div className="text-[11px] text-mute">{p.stale ? 'Not recently confirmed' : `As of ${p.ago}`} · Sample</div></Card>)}</div></section>
      <section aria-labelledby="am"><h2 id="am" className="mb-2 text-xl font-bold">Working now</h2>
        <Card className="p-4"><div className="flex flex-wrap gap-2">{live.length ? live.map((a: any) => <AmenityIcon key={a.key} k={a.key} live label={undefined as any} size="md" />) : <span className="text-mute">Nothing confirmed recently.</span>}</div>
          <p className="mt-2 text-xs text-mute">{d.community.confirmations[0] ? `Latest customer confirmation ${d.community.confirmations[0].ago}.` : 'No customer confirmations yet.'}</p></Card></section>
      <p className="text-center"><Link className="font-semibold text-link underline" href={`/outlet/${d.outlet.code}`}>Full profile: prices, amenities, people and planet, community, offers</Link></p>
    </Container>
  );
}
export default function Page({ params }: { params: Promise<{ code: string }> }) { const { code } = use(params); return <Suspense><Landing code={code.toUpperCase()} /></Suspense>; }
