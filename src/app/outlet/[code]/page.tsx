'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useApi, useMe } from '@/lib/api';
import { Button, Container, ErrorBox, SkeletonCards, Tabs } from '@/components/ui';
import { AmenitiesSection, CommunitySection, OffersSection, OutletHeader, PeopleSection, PricesSection, ProofSection } from '@/components/outletviews';
import { useTranslations } from 'next-intl';

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase(); const t = useTranslations('outlet');
  const { data: d, error, loading, reload } = useApi<any>(`outlets/${code}`); const { user } = useMe(); const [tab, setTab] = useState('proof');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (loading || !d) return <Container><SkeletonCards n={3} /></Container>;
  const tabs = [['proof', t('proof')], ['prices', t('prices')], ['amenities', t('amenities')], ['people', t('people')], ['community', t('community')], ['offers', t('offers')]].map(([key, label]) => ({ key, label }));
  return <Container>
    <OutletHeader d={d} />
    <div className="mb-4 flex flex-wrap gap-2"><Link href={`/bill?outlet=${code}`}><Button>{t('upload')}</Button></Link><Link href={`/report?outlet=${code}&kind=short_delivery`}><Button v="outline">{t('short')}</Button></Link><Link href="/discover"><Button v="ghost">{t('another')}</Button></Link></div>
    <Tabs tabs={tabs} value={tab} onChange={setTab} label="Outlet sections" />
    <div className="mt-4" role="tabpanel">
      {tab === 'proof' && <ProofSection d={d} />}{tab === 'prices' && <PricesSection d={d} />}{tab === 'amenities' && <AmenitiesSection d={d} canVote={!!user} onVoted={reload} />}
      {tab === 'people' && <PeopleSection d={d} />}{tab === 'community' && <CommunitySection d={d} />}{tab === 'offers' && <OffersSection d={d} />}
      {tab === 'amenities' && !user && <p className="mt-3 text-sm text-mute"><Link className="font-semibold text-link underline" href="/login">Sign in</Link> to confirm an amenity. Browsing never needs a login.</p>}
    </div>
  </Container>;
}
