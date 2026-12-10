'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button, Card, Input, Label, Notice } from './ui';
import { ROLE_HOME } from './shell';
export function StaffLogin() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return <Card className="mx-auto max-w-md p-5"><details><summary className="min-h-touch cursor-pointer font-bold">Staff sign-in (dealer, officer, test centre, admin)</summary>
    <form className="mt-3 space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { const r = await api('auth/staff', { body: { email, password: pw } }); window.location.href = ROLE_HOME[r.user.role] ?? '/'; } catch (x: any) { setErr(x.message); setBusy(false); } }}>
      <div><Label htmlFor="se">Email</Label><Input id="se" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div><Label htmlFor="sp">Password</Label><Input id="sp" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      {err && <Notice tone="bad">{err}</Notice>}<Button type="submit" loading={busy} className="w-full">Sign in</Button>
      <p className="text-xs text-mute">Staff accounts are seeded with the password set in the SEED_STAFF_PASSWORD environment variable.</p></form></details></Card>;
}
