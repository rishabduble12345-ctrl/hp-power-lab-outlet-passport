'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, Droplets, ZapOff, WifiOff, Timer, Flame, Check } from 'lucide-react';
import { api, ApiFail } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Notice, PageTitle, SkeletonCards, cn } from '@/components/ui';
import { FUEL_LABEL } from '@/lib/constants';

const QUEUE = 'pl_close_queue', SHEET = 'pl_close_sheet';
const readQ = (): any[] => { try { return JSON.parse(localStorage.getItem(QUEUE) ?? '[]'); } catch { return []; } };
const writeQ = (q: any[]) => localStorage.setItem(QUEUE, JSON.stringify(q));

export default function Page() {
  const [sheet, setSheet] = useState<any>(null); const [err, setErr] = useState(''); const [short, setShort] = useState<Record<string, number>>({}); const [water, setWater] = useState<Record<string, boolean>>({}); const [fault, setFault] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState<any>(null); const [busy, setBusy] = useState(false); const [queued, setQueued] = useState(readQ().length); const [online, setOnline] = useState(true); const [edit, setEdit] = useState(false); const [left, setLeft] = useState(0);
  const t0 = useRef<number>(Date.now());
  const apply = useCallback((s: any) => {
    setSheet(s); setShort(Object.fromEntries(s.nozzles.map((n: any) => [n.id, s.today ? (s.today.data.nozzles.find((x: any) => x.id === n.id)?.short ?? 0) : 0]))); setWater(Object.fromEntries(s.tanks.map((t: string) => [t, s.today ? !!s.today.data.water?.[t] : false]))); setFault(Object.fromEntries(s.chargers.map((c: any) => [c.id, c.fault])));
  }, []);
  const load = useCallback(async () => { try { const s = await api('dealer/close-sheet'); localStorage.setItem(SHEET, JSON.stringify(s)); apply(s); if (s.today) setDone({ durationSec: s.today.durationSec, streak: s.streak, editableUntil: s.today.editableUntil, existing: true }); } catch (e: any) { const c = localStorage.getItem(SHEET); if (c) apply(JSON.parse(c)); else setErr(e.message); } }, [apply]);
  const sync = useCallback(async () => {
    const q = readQ(); if (!q.length || !navigator.onLine) return; const rest: any[] = [];
    for (const item of q) { try { await api('dealer/close', { body: item }); } catch (e: any) { if (!(e instanceof ApiFail) || e.status >= 500) rest.push(item); } }
    writeQ(rest); setQueued(rest.length); if (rest.length < q.length) load();
  }, [load]);
  useEffect(() => { load(); setOnline(navigator.onLine); const on = () => { setOnline(true); sync(); }; const off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); sync(); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, [load, sync]);
  useEffect(() => { if (!done?.editableUntil) return; const id = setInterval(() => setLeft(Math.max(0, Math.round((new Date(done.editableUntil).getTime() - Date.now()) / 1000))), 1000); return () => clearInterval(id); }, [done]);
  const step = (id: string, d: number) => setShort((s) => ({ ...s, [id]: Math.max(-200, Math.min(500, (s[id] ?? 0) + d)) }));
  const submit = async () => {
    setBusy(true); setErr('');
    const body = { date: sheet.date, clientId: `${sheet.date}-${Math.random().toString(36).slice(2, 9)}`, durationSec: Math.round((Date.now() - t0.current) / 1000), nozzles: sheet.nozzles.map((n: any) => ({ id: n.id, short: short[n.id] ?? 0 })), water, chargers: fault };
    try { const r = await api('dealer/close', { body }); setDone({ durationSec: r.edited ? r.durationSec : body.durationSec, streak: r.streak, editableUntil: r.editableUntil }); setEdit(false); load(); }
    catch (e: any) { if (e instanceof ApiFail && e.status < 500) setErr(e.message); else { const q = [...readQ(), body]; writeQ(q); setQueued(q.length); setDone({ durationSec: body.durationSec, streak: sheet.streak + 1, offline: true }); } }
    finally { setBusy(false); }
  };
  if (err && !sheet) return <Container><ErrorBox error={err} /></Container>;
  if (!sheet) return <Container><SkeletonCards n={3} /></Container>;
  if (done && !edit) return (
    <Container className="max-w-xl"><Card className="space-y-4 p-6 text-center" data-testid="close-done">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-okbg text-ok"><Check className="h-10 w-10" aria-hidden /></div>
      <h1 className="text-3xl font-extrabold" role="status">Closed in {done.durationSec} s</h1>
      {done.offline ? <Notice tone="warn"><WifiOff className="mr-1 inline h-4 w-4" aria-hidden />Saved on this phone. It will send by itself when you are back online.</Notice> : <p className="text-mute">Sent and dated {sheet.date}.</p>}
      <div className="flex items-center justify-center gap-2 text-lg font-bold"><Flame className="h-6 w-6 text-signal" aria-hidden />{done.streak}-day streak</div>
      {done.editableUntil && left > 0 ? <p className="text-sm text-mute"><Timer className="mr-1 inline h-4 w-4" aria-hidden />You can edit for {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} more. After that it locks with an audit trail.</p> : !done.offline && <p className="text-sm text-mute">This close is locked. Edits are no longer possible.</p>}
      <div className="flex justify-center gap-2">{done.editableUntil && left > 0 && <Button v="outline" onClick={() => setEdit(true)}>Edit reading</Button>}<Link href="/dealer/proof"><Button>See proof dashboard</Button></Link></div>
    </Card></Container>);
  return (
    <Container className="max-w-xl space-y-4">
      <PageTitle title="Daily close" sub="Pour 5 litres into the standard measure. Enter how many ml short (+) or over (−) it was." right={!online ? <Badge tone="warn"><WifiOff className="h-3 w-3" aria-hidden />Offline</Badge> : queued ? <Badge tone="info">{queued} waiting to send</Badge> : undefined} />
      {sheet.nozzles.map((n: any) => { const v = short[n.id] ?? 0; const tone = Math.abs(v) <= 10 ? 'ok' : v >= 25 ? 'bad' : 'warn';
        return <Card key={n.id} className="p-4"><div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-bold">Pump {n.number} · {FUEL_LABEL[n.fuel]}</h2><Badge tone={tone}>{Math.abs(v) <= 10 ? 'Within 10 ml' : v > 0 ? `${v} ml short` : `${-v} ml over`}</Badge></div>
          <div className="grid grid-cols-[repeat(5,minmax(0,1fr))] items-center gap-1.5">
            <button className="min-h-[56px] rounded-xl bg-surface2 text-base font-bold" onClick={() => step(n.id, -5)} aria-label={`Pump ${n.number} minus 5`}>−5</button>
            <button className="grid min-h-[56px] place-items-center rounded-xl bg-surface2" onClick={() => step(n.id, -1)} aria-label={`Pump ${n.number} minus 1`}><Minus aria-hidden /></button>
            <div className="num text-center text-4xl font-extrabold" data-testid={`val-${n.number}`} aria-live="polite">{v > 0 ? '+' : ''}{v}</div>
            <button className="grid min-h-[56px] place-items-center rounded-xl bg-brand text-white" onClick={() => step(n.id, 1)} aria-label={`Pump ${n.number} plus 1`} data-testid={`plus1-${n.number}`}><Plus aria-hidden /></button>
            <button className="min-h-[56px] rounded-xl bg-brand text-base font-bold text-white" onClick={() => step(n.id, 5)} aria-label={`Pump ${n.number} plus 5`} data-testid={`plus5-${n.number}`}>+5</button></div>
          <p className="mt-1 text-center text-xs text-mute">ml short of 5 litres</p></Card>; })}
      <Card className="p-4"><h2 className="mb-2 font-bold">Water probe</h2><div className="grid gap-2">{sheet.tanks.map((t: string) => <button key={t} role="checkbox" aria-checked={!!water[t]} data-testid={`water-${t}`} onClick={() => setWater({ ...water, [t]: !water[t] })} className={cn('flex min-h-[56px] items-center justify-between rounded-xl border-2 px-4 text-left font-semibold', water[t] ? 'border-ok bg-okbg text-ok' : 'border-line')}><span className="flex items-center gap-2"><Droplets className="h-5 w-5" aria-hidden />Tank {t}: probe done, no water</span>{water[t] && <Check aria-hidden />}</button>)}</div></Card>
      {sheet.chargers.length > 0 && <Card className="p-4"><h2 className="mb-2 font-bold">Chargers</h2><p className="mb-2 text-xs text-mute">Tap a charger that is faulty. Customers see its real state.</p><div className="grid gap-2">{sheet.chargers.map((c: any) => <button key={c.id} role="switch" aria-checked={!!fault[c.id]} data-testid={`fault-${c.id}`} onClick={() => setFault({ ...fault, [c.id]: !fault[c.id] })} className={cn('flex min-h-[56px] items-center justify-between rounded-xl border-2 px-4 font-semibold', fault[c.id] ? 'border-bad bg-badbg text-bad' : 'border-line')}><span className="flex items-center gap-2"><ZapOff className="h-5 w-5" aria-hidden />{c.label}</span>{fault[c.id] ? 'Fault' : 'Working'}</button>)}</div></Card>}
      {err && <ErrorBox error={err} />}
      <Button size="lg" className="sticky bottom-3 w-full" loading={busy} onClick={submit} data-testid="submit-close">{edit ? 'Save change' : 'Submit close'}</Button>
    </Container>
  );
}
