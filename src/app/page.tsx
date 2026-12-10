import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button, Card, Container } from '@/components/ui';
import { HomePassport } from '@/components/homepassport';
import { Ladder } from '@/components/passport';
import { QrCode, Search, Store, Gift } from 'lucide-react';

export default async function Home() {
  const t = await getTranslations('home'); const n = await getTranslations('nav');
  return (
    <>
      <section className="bg-gradient-to-b from-brand-soft to-bg">
        <Container className="grid items-center gap-8 py-10 md:grid-cols-2 md:py-16">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-widest text-signal">HP Power Lab · Outlet Passport</p>
            <h1 className="text-4xl font-extrabold tracking-tight text-link md:text-6xl">{t('title')}</h1>
            <p className="mt-4 max-w-xl text-lg text-mute">{t('sub')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/discover"><Button size="lg"><Search className="h-5 w-5" aria-hidden />{t('cta1')}</Button></Link>
              <Link href="/scan"><Button size="lg" v="outline"><QrCode className="h-5 w-5" aria-hidden />{t('cta2')}</Button></Link>
            </div>
          </div>
          <HomePassport />
        </Container>
      </section>
      <Container>
        <h2 className="text-2xl font-extrabold">{t('ladder')}</h2>
        <p className="mb-4 mt-1 max-w-2xl text-mute">{t('ladderSub')}</p>
        <Ladder />
        <p className="mt-3 text-sm"><Link className="font-semibold text-link underline" href="/levels">{n('levels')}</Link></p>
      </Container>
      <Container className="grid gap-4 md:grid-cols-3">
        {[[Store, t('forDealers'), '/for-dealers'], [Gift, t('forCustomers'), '/for-customers'], [QrCode, n('how'), '/how-it-works']].map(([I, label, href]: any) => (
          <Link key={href} href={href}><Card className="flex h-full items-center gap-4 p-5 transition hover:-translate-y-0.5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand text-white"><I className="h-6 w-6" aria-hidden /></span><span className="font-bold">{label}</span></Card></Link>
        ))}
      </Container>
    </>
  );
}
