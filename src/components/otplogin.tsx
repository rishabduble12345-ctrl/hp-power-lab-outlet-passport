'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { api, useApi } from '@/lib/api';
import { Button, Card, Input, Label, Notice, Skeleton } from './ui';
import { ShieldCheck } from 'lucide-react';

export function OtpLogin() {
  const t = useTranslations('login'); const router = useRouter(); const next = useSearchParams().get('next') ?? '/passport';
  const { data: consent } = useApi<{ version: string; title: string; points: string[] }>('consent');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState(''); const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [agree, setAgree] = useState(false); const [adult, setAdult] = useState(false);
  const [demo, setDemo] = useState<string | undefined>(); const [secs, setSecs] = useState(0); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (secs <= 0) return; const id = setTimeout(() => setSecs(secs - 1), 1000); return () => clearTimeout(id); }, [secs]);
  const send = async () => {
    setErr(''); setBusy(true);
    try { const r = await api('auth/otp/send', { body: { phone } }); setDemo(r.demoCode); setSecs(r.resendIn); setStep('code'); setDigits(['', '', '', '', '', '']); setTimeout(() => refs.current[0]?.focus(), 50); }
    catch (e: any) { setErr(e.message); if (e.data?.retryAfter) setSecs(e.data.retryAfter); } finally { setBusy(false); }
  };
  const verify = async (code = digits.join('')) => {
    if (code.length < 6) return setErr('Enter all 6 digits.');
    setErr(''); setBusy(true);
    try { await api('auth/otp/verify', { body: { phone, code, consent: consent ? { version: consent.version, adult } : undefined } }); window.location.href = next; }
    catch (e: any) { setErr(e.message); setBusy(false); }
  };
  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) { const arr = d.slice(0, 6).split(''); setDigits([...arr, ...Array(6 - arr.length).fill('')]); refs.current[Math.min(arr.length, 5)]?.focus(); if (arr.length === 6) verify(arr.join('')); return; }
    const n = [...digits]; n[i] = d; setDigits(n);
    if (d && i < 5) refs.current[i + 1]?.focus();
    if (d && i === 5 && n.every(Boolean)) verify(n.join(''));
  };
  const fill = () => { if (!demo) return; setDigits(demo.split('')); refs.current[5]?.focus(); };
  void router;
  return (
    <Card className="mx-auto max-w-md p-5">
      <h1 className="mb-1 flex items-center gap-2 text-2xl font-extrabold"><ShieldCheck className="h-6 w-6 text-link" aria-hidden />{t('title')}</h1>
      <p className="mb-4 text-sm text-mute">Browsing never needs a login. Sign in to upload bills and earn sample rewards.</p>
      {step === 'phone' ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div><Label htmlFor="phone">{t('phone')}</Label><div className="flex gap-2"><span className="grid min-h-touch place-items-center rounded-xl bg-surface2 px-3 font-semibold">+91</span><Input id="phone" data-testid="phone" inputMode="numeric" autoComplete="tel-national" maxLength={12} placeholder="9000000001" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))} /></div></div>
          {!consent ? <Skeleton className="h-28" /> : (
            <div className="space-y-2 rounded-xl bg-surface2 p-3 text-sm"><div className="font-bold">{consent.title} <span className="font-normal text-mute">(notice {consent.version})</span></div><ul className="space-y-1">{consent.points.map((p) => <li key={p} className="ml-4 list-disc">{p}</li>)}</ul>
              <label className="flex min-h-touch items-center gap-3 font-semibold"><input type="checkbox" data-testid="agree" className="h-6 w-6" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{t('consent')}</label>
              <label className="flex min-h-touch items-center gap-3 font-semibold"><input type="checkbox" data-testid="adult" className="h-6 w-6" checked={adult} onChange={(e) => setAdult(e.target.checked)} />{t('adult')}</label></div>)}
          {err && <Notice tone="bad">{err}</Notice>}
          <Button type="submit" className="w-full" loading={busy} disabled={phone.replace(/\D/g, '').length < 10 || !agree || !adult} data-testid="send-code">{t('send')}</Button>
          <p className="text-xs text-mute">Returning users: the consent boxes are only needed for a new account, but ticking them is harmless.</p>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm">Code sent to +91 {phone.replace(/\D/g, '').slice(-10).replace(/^(\d{2})\d{6}(\d{2})$/, '$1••••••$2')}. <button className="font-semibold text-link underline" onClick={() => setStep('phone')}>Change</button></p>
          {demo && <button onClick={fill} data-testid="demo-otp" className="flex min-h-touch w-full items-center justify-between rounded-xl border-2 border-dashed border-signal bg-badbg px-4 text-bad"><span className="font-bold">{t('demoChip')} <span className="num tracking-widest">{demo}</span></span><span className="text-sm font-semibold underline">{t('tap')}</span></button>}
          {demo && <p className="text-xs text-mute">No SMS is sent in the concept environment, so the code is shown here.</p>}
          <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
            {digits.map((d, i) => <input key={i} ref={(el) => { refs.current[i] = el; }} data-testid={`otp-${i}`} aria-label={`Digit ${i + 1}`} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6} value={d} onChange={(e) => setDigit(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }} className="num h-14 w-full min-w-0 rounded-xl border-2 border-line bg-surface text-center text-2xl font-bold focus:border-brand" />)}
          </div>
          {err && <Notice tone="bad">{err}</Notice>}
          <Button className="w-full" loading={busy} onClick={() => verify()} data-testid="verify">{t('verify')}</Button>
          <Button v="ghost" className="w-full" disabled={secs > 0 || busy} onClick={send}>{secs > 0 ? `${t('resend')} ${secs}s` : t('resend')}</Button>
        </div>
      )}
    </Card>
  );
}
