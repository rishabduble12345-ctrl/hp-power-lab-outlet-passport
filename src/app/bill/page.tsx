'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Check, X, Download, AlertTriangle, Loader2 } from 'lucide-react';
import { api, useApi, useMe } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Input, Label, Notice, PageTitle, Select } from '@/components/ui';
import { Stamp } from '@/components/passport';
import { SAMPLES, sampleBlob } from '@/lib/samplebills';
import { cn } from '@/components/ui';
import { useShareLocation } from '@/lib/geo';
import { ShareLocation } from '@/components/sharelocation';

const FIELDS: { key: string; label: string; type?: string }[] = [
  { key: 'outletCode', label: 'Outlet code' }, { key: 'dateTime', label: 'Date and time (ISO)' }, { key: 'product', label: 'Product' }, { key: 'litres', label: 'Litres', type: 'number' },
  { key: 'rate', label: 'Rate per litre (₹)', type: 'number' }, { key: 'amount', label: 'Amount (₹)', type: 'number' }, { key: 'pump', label: 'Pump no.', type: 'number' }, { key: 'billNo', label: 'Bill no.' },
];
type Stage = 'pick' | 'reading' | 'review' | 'correct' | 'sending' | 'done';

function Bill() {
  const sp = useSearchParams(); const { user, loading: meLoading } = useMe(); const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>('pick'); const [err, setErr] = useState(''); const [ex, setEx] = useState<any>(null); const [fields, setFields] = useState<any>({}); const [shown, setShown] = useState(0); const [result, setResult] = useState<any>(null);
  const share = useShareLocation();
  const { data: list } = useApi<any>('outlets?limit=100');
  const prices: Record<string, number> = {}; list?.outlets?.forEach((o: any) => Object.entries(o.prices).forEach(([f, p]: any) => { prices[`${o.code}:${f}`] = p.price; }));
  const upload = async (file: File) => {
    setErr(''); setStage('reading');
    const form = new FormData(); form.append('file', file); const pos = await share.position(); if (pos) { form.append('lat', String(pos.lat)); form.append('lng', String(pos.lng)); }
    try { const r = await api('bills/extract', { form }); setEx(r); setFields(Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [k, v ?? '']))); setShown(0); setStage('review');
      let i = 0; const id = setInterval(() => { i++; setShown(i); if (i >= FIELDS.length) clearInterval(id); }, 280); }
    catch (e: any) { setErr(e.message); setStage('pick'); }
  };
  const trySample = async (n: number) => { const def = SAMPLES()[n - 1]; const blob = await sampleBlob(def, prices); await upload(new File([blob], `sample-bill-${n}.png`, { type: 'image/png' })); };
  const download = async (n: number) => { const def = SAMPLES()[n - 1]; const blob = await sampleBlob(def, prices); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sample-bill-${n}.png`; a.click(); };
  const confirm = async () => { setStage('sending'); setErr(''); try { const r = await api(`bills/${ex.id}/confirm`, { body: { fields } }); setResult(r); setStage('done'); } catch (e: any) { setErr(e.message); setStage('review'); } };
  const low: string[] = ex?.lowFields ?? [];
  if (meLoading) return <Container><div className="skeleton h-40" /></Container>;
  if (!user) return <Container className="max-w-xl"><PageTitle title="Upload my bill" /><Notice>Sign in to save a bill and earn sample points. Browsing needs no login.</Notice><Link href={`/login?next=${encodeURIComponent('/bill' + (sp.get('outlet') ? '?outlet=' + sp.get('outlet') : ''))}`}><Button className="mt-3">Sign in</Button></Link></Container>;
  return (
    <Container className="max-w-2xl">
      <PageTitle title="Upload my bill" sub="One photo. We read it, run simple checks, and you confirm with one tap." />
      {err && <div className="mb-3"><ErrorBox error={err} /></div>}
      {stage === 'pick' && <div className="space-y-4">
        <Card className="p-5"><input ref={fileRef} type="file" accept="image/jpeg,image/png" capture="environment" className="sr-only" id="bill-file" data-testid="bill-file" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <label htmlFor="bill-file"><span className="inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-7 text-lg font-semibold text-white shadow-soft hover:bg-brand-700"><Camera className="h-5 w-5" aria-hidden />Take or choose a bill photo</span></label>
          <ShareLocation on={share.on} toggle={share.toggle} className="mt-3" />
          <p className="mt-2 text-xs text-mute">JPEG or PNG, up to 6 MB. Location data in the photo is removed on upload. Photos are deleted after 90 days.</p></Card>
        <Card className="p-5"><h2 className="font-bold">No bill handy? Use a sample bill</h2><p className="mb-3 text-sm text-mute">Sample bills are drawn with yesterday&apos;s date. Try them in order: 1, 2, 3, then 4.</p>
          <ul className="space-y-2">{SAMPLES().map((s) => <li key={s.n} className="rounded-xl bg-surface2 p-3"><div className="font-semibold">{s.title}</div><div className="text-sm text-mute">{s.blurb}</div><div className="mt-2 flex gap-2"><Button size="sm" onClick={() => trySample(s.n)} data-testid={`sample-${s.n}`} disabled={!list}>Use this sample</Button><Button size="sm" v="ghost" onClick={() => download(s.n)} disabled={!list}><Download className="h-4 w-4" aria-hidden />Download PNG</Button></div></li>)}</ul></Card></div>}
      {stage === 'reading' && <Card className="grid place-items-center gap-3 p-10" role="status"><Loader2 className="h-10 w-10 animate-spin text-link" aria-hidden /><p className="font-semibold">Reading your bill…</p></Card>}
      {(stage === 'review' || stage === 'correct' || stage === 'sending') && ex && <div className="space-y-4">
        <Card className="p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">What we read</h2><Badge tone="info" icon={false}>{ex.reader.startsWith('anthropic') ? 'Read by AI' : 'Scripted demo reader'}</Badge></div>
          {ex.note && <Notice className="mb-3">{ex.note}</Notice>}
          <dl className="grid gap-2">{FIELDS.map((f, i) => { const conf = ex.confidence[f.key] ?? 0; const isLow = low.includes(f.key) || fields[f.key] === '';
            return <AnimatePresence key={f.key}>{i < shown && <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3 py-2"><dt className="text-sm text-mute">{f.label}</dt><dd className="flex items-center gap-2 font-bold num"><span data-testid={`read-${f.key}`}>{String(fields[f.key] ?? '') || '—'}</span>{isLow ? <Badge tone="warn">Check this ({Math.round(conf * 100)}%)</Badge> : <Badge tone="ok">{Math.round(conf * 100)}%</Badge>}</dd></motion.div>}</AnimatePresence>; })}</dl></Card>
        {shown >= FIELDS.length && <>
          {(low.length > 0 || stage === 'correct' || FIELDS.some((f) => fields[f.key] === '')) ? <Card className="p-5"><h2 className="mb-1 font-bold">One-screen correction</h2><p className="mb-3 text-sm text-mute">Fix only what looks wrong. Fields we were unsure about are marked.</p>
            <div className="grid gap-3 sm:grid-cols-2">{FIELDS.map((f) => <div key={f.key}><Label htmlFor={`f-${f.key}`}>{f.label}{(low.includes(f.key) || fields[f.key] === '') && <span className="text-warn"> · please check</span>}</Label><Input id={`f-${f.key}`} data-testid={`f-${f.key}`} type={f.type === 'number' ? 'number' : 'text'} step="any" value={fields[f.key] ?? ''} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} className={cn((low.includes(f.key) || fields[f.key] === '') && 'border-warn')} /></div>)}</div></Card> : null}
          <Card className="p-5"><h2 className="mb-2 font-bold">Checks</h2><ul className="space-y-1.5">{ex.checks.map((c: any) => <li key={c.key} className="flex items-start gap-2 text-sm">{c.ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden /> : c.key === 'qr' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-bad" aria-hidden />}<span><b>{c.label}.</b> {c.detail}</span></li>)}</ul><p className="mt-2 text-xs text-mute">Checks run again with your final values when you confirm.</p></Card>
          <div className="sticky bottom-3 flex gap-2"><Button size="lg" className="flex-1" onClick={confirm} loading={stage === 'sending'} data-testid="confirm-bill">Confirm and save</Button><Button size="lg" v="ghost" onClick={() => { setStage('pick'); setEx(null); }}>Start over</Button></div></>}
      </div>}
      {stage === 'done' && result && (result.status === 'accepted' ? (
        <Card className="space-y-4 p-6 text-center" data-testid="bill-accepted">
          <div className="mx-auto w-fit"><Stamp date={result.stamp.date} label={result.outlet.code} sub="Bill saved" size={140} tone="red" landing /></div>
          <p className="text-xl font-extrabold" role="status">{result.message}</p>
          {result.points > 0 ? <Badge tone="ok" className="text-base">+{result.points} sample points</Badge> : <Notice>{result.pointsNote}</Notice>}
          <div className="flex justify-center gap-2"><Link href="/passport"><Button>See my Passport</Button></Link><Button v="ghost" onClick={() => { setStage('pick'); setEx(null); setResult(null); }}>Add another bill</Button></div>
        </Card>) : (
        <Card className="space-y-3 p-6" data-testid="bill-rejected"><div className="flex items-center gap-2 text-lg font-bold text-bad"><X aria-hidden />This bill was not saved</div><p>{result.reason}</p>
          <ul className="space-y-1 text-sm">{result.checks.filter((c: any) => !c.ok && c.key !== 'qr').map((c: any) => <li key={c.key}>• {c.label}: {c.detail}</li>)}</ul>
          <div className="flex flex-wrap gap-2">{result.reportHint && <Link href={`/report?outlet=${result.reportHint.outlet}&kind=price_mismatch`}><Button v="outline">Report a price mismatch</Button></Link>}<Button v="ghost" onClick={() => { setStage('pick'); setEx(null); setResult(null); }}>Try another bill</Button></div></Card>))}
    </Container>
  );
}
export default function Page() { return <Suspense><Bill /></Suspense>; }
