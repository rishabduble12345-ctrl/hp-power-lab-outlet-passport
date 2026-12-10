'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, useApi, useMe } from '@/lib/api';
import { Button, Card, Container, ErrorBox, Label, Notice, PageTitle, Select, Textarea } from '@/components/ui';
import { REPORT_KINDS } from '@/lib/constants';
import { useLocale } from 'next-intl';

function Report() {
  const sp = useSearchParams(); const lang = useLocale(); const { user, loading } = useMe();
  const [kind, setKind] = useState(sp.get('kind') ?? 'short_delivery'); const [text, setText] = useState(''); const [pump, setPump] = useState(sp.get('pump') ?? ''); const [photo, setPhoto] = useState<File | null>(null);
  const code = (sp.get('outlet') ?? '').toUpperCase(); const { data: d } = useApi<any>(code ? `outlets/${code}` : null);
  const [err, setErr] = useState(''); const [done, setDone] = useState<any>(null); const [busy, setBusy] = useState(false);
  if (loading) return null;
  if (!user) return <Container className="max-w-xl"><PageTitle title="Report" /><Notice>Sign in to send a report. Browsing needs no login.</Notice><Link href={`/login?next=${encodeURIComponent(`/report?outlet=${code}&kind=${kind}`)}`}><Button className="mt-3">Sign in</Button></Link></Container>;
  const submit = async () => {
    setBusy(true); setErr('');
    const f = new FormData(); f.append('outlet', code); f.append('kind', kind); if (text) f.append('text', text); if (pump) f.append('nozzle', pump); if (photo) f.append('photo', photo);
    try { setDone(await api('reports', { form: f })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (done) return <Container className="max-w-xl"><Card className="space-y-3 p-6" data-testid="report-done"><h1 className="text-2xl font-extrabold">Thank you</h1><p>{done.message}</p>{done.points > 0 && <p className="font-bold text-ok">+{done.points} sample points</p>}<Link href={`/o/${code}`}><Button>Back to the outlet</Button></Link></Card></Container>;
  const kd = REPORT_KINDS.find((k) => k.key === kind)!;
  return <Container className="max-w-xl"><PageTitle title="Tell us what you noticed" sub={d ? `${d.outlet.name} (${code})` : code} />
    {kind === 'short_delivery' && <Notice className="mb-3">This is a gentle signal, not an accusation. It goes to the dealer and to a person who reviews it. Many things can cause a difference.</Notice>}
    <Card className="space-y-4 p-5">
      {!code && <Notice tone="warn">Open this form from an outlet page so we know which outlet it is about.</Notice>}
      <div><Label htmlFor="kind">What happened?</Label><Select id="kind" className="w-full" value={kind} onChange={(e) => setKind(e.target.value)}>{REPORT_KINDS.map((k) => <option key={k.key} value={k.key}>{lang === 'hi' ? k.hi : k.label}</option>)}</Select></div>
      {(kind === 'short_delivery' || kind === 'charger_dead') && <div><Label htmlFor="pump">{kind === 'charger_dead' ? 'Charger number' : 'Pump number'} (optional)</Label><Select id="pump" className="w-full" value={pump} onChange={(e) => setPump(e.target.value)}><option value="">Not sure</option>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</Select></div>}
      <div><Label htmlFor="text">Details (optional, up to 500 characters)</Label><Textarea id="text" rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="What did you see?" /><p className="text-xs text-mute">Please do not add phone numbers or names. Text you write is treated as information only.</p></div>
      <div><Label htmlFor="photo">Photo (optional)</Label><input id="photo" type="file" accept="image/jpeg,image/png" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="block min-h-touch w-full" /></div>
      {err && <ErrorBox error={err} />}
      <Button size="lg" className="w-full" loading={busy} disabled={!code} onClick={submit} data-testid="send-report">Send report</Button>
      <p className="text-xs text-mute">{kd.signal ? 'This type is also added as a signal that helps officers decide where to look first.' : 'This goes to the dealer inbox.'} Dealers never see who you are.</p>
    </Card></Container>;
}
export default function Page() { return <Suspense><Report /></Suspense>; }
