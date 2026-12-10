'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Menu, X, Moon, Sun, Languages, Bell, UserCircle2, ChevronDown } from 'lucide-react';
import { BrandMark } from './brand';
import { Button, cn } from './ui';
import { api, useMe } from '@/lib/api';

export const ROLE_HOME: Record<string, string> = { customer: '/passport', dealer: '/dealer', officer: '/watchtower', officer_kol: '/watchtower', testcentre: '/test-centre', admin: '/admin' };

export function Banner() {
  const t = useTranslations();
  return <div className="bg-brand-800 px-3 py-1 text-center text-xs font-medium text-white" role="note">{t('banner')}</div>;
}

export function LangToggle() {
  const lang = useLocale(); const router = useRouter();
  return <button className="inline-flex min-h-touch items-center gap-1 rounded-xl px-3 text-sm font-semibold hover:bg-surface2" aria-label={lang === 'en' ? 'हिन्दी, switch the language to Hindi' : 'English, switch the language to English'} onClick={() => { document.cookie = `lang=${lang === 'en' ? 'hi' : 'en'}; path=/; max-age=31536000; samesite=lax`; router.refresh(); }}><Languages className="h-4 w-4" aria-hidden />{lang === 'en' ? 'हिन्दी' : 'English'}</button>;
}
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  return <button aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid min-h-touch min-w-touch place-items-center rounded-xl hover:bg-surface2" onClick={() => { const d = !dark; setDark(d); document.documentElement.classList.toggle('dark', d); try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch { /* ignore */ } }}>{dark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}</button>;
}

export function DemoSwitcher() {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState('');
  const t = useTranslations('nav');
  const roles = [['customer', 'Customer'], ['dealer', 'Dealer'], ['officer', 'Officer (all areas)'], ['officer_kol', 'Area officer (Kolkata)'], ['testcentre', 'Test centre'], ['admin', 'Admin']] as const;
  const go = async (r: string) => { setBusy(r); try { await api('auth/demo', { body: { role: r } }); window.location.href = ROLE_HOME[r]; } catch { setBusy(''); } };
  return (
    <div className="relative">
      <Button v="red" size="sm" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">{t('demo')} <ChevronDown className="h-4 w-4" aria-hidden /></Button>
      {open && <div role="menu" className="absolute right-0 z-50 mt-2 w-60 rounded-card border border-line bg-surface p-2 shadow-soft">
        <p className="px-2 pb-1 text-xs text-mute">One tap logs in as a synthetic account.</p>
        {roles.map(([r, l]) => <button key={r} role="menuitem" data-testid={`demo-${r}`} disabled={!!busy} onClick={() => go(r)} className="flex min-h-touch w-full items-center justify-between rounded-lg px-3 text-left font-semibold hover:bg-surface2">{l}{busy === r && <span className="text-xs text-mute">…</span>}</button>)}
      </div>}
    </div>
  );
}

export function Header() {
  const t = useTranslations('nav'); const path = usePathname(); const { user, demoMode } = useMe(); const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { if (user) api('notifications').then((r) => setUnread(r.unread)).catch(() => {}); }, [user, path]);
  const staff = user && user.role !== 'customer';
  const links: [string, string][] = [['/discover', t('discover')], ['/scan', t('scan')], ...(user?.role === 'customer' ? [['/passport', t('passport')] as [string, string]] : []), ['/rewards', t('rewards')], ['/how-it-works', t('how')], ['/for-dealers', t('dealers')]];
  if (staff) links.unshift([ROLE_HOME[user.role], user.role === 'dealer' ? t('dealer') : user.role === 'officer' ? t('watchtower') : user.role === 'testcentre' ? t('testcentre') : t('admin')]);
  const signOut = async () => { await api('auth/logout', { method: 'POST', body: {} }); window.location.href = '/'; };
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
        <BrandMark />
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
          {links.map(([h, l]) => <Link key={h} href={h} className={cn('rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface2', path.startsWith(h) && 'text-link underline decoration-signal decoration-2 underline-offset-8')}>{l}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <LangToggle /><ThemeToggle />
          {user && <Link href="/inbox" aria-label={`Inbox, ${unread} unread`} className="relative grid min-h-touch min-w-touch place-items-center rounded-xl hover:bg-surface2"><Bell className="h-5 w-5" aria-hidden />{unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-signal px-1 text-[10px] font-bold text-white">{unread}</span>}</Link>}
          {demoMode && <div className="hidden sm:block"><DemoSwitcher /></div>}
          {user ? <div className="hidden items-center gap-1 sm:flex"><Link href="/account" className="inline-flex min-h-touch items-center gap-1 rounded-xl px-3 text-sm font-semibold hover:bg-surface2"><UserCircle2 className="h-5 w-5" aria-hidden />{user.name ?? t('account')}</Link><Button v="ghost" size="sm" onClick={signOut}>{t('signout')}</Button></div>
            : <Link href="/login" className="hidden sm:block"><Button v="primary" size="sm">{t('signin')}</Button></Link>}
          <button className="grid min-h-touch min-w-touch place-items-center rounded-xl hover:bg-surface2 lg:hidden" aria-label={t('menu')} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && <div className="border-t border-line bg-bg px-4 pb-4 lg:hidden"><nav aria-label="Mobile" className="grid gap-1 pt-2">
        {links.map(([h, l]) => <Link key={h} href={h} className="flex min-h-touch items-center rounded-lg px-3 font-semibold hover:bg-surface2">{l}</Link>)}
        <Link href={user ? '/account' : '/login'} className="flex min-h-touch items-center rounded-lg px-3 font-semibold hover:bg-surface2">{user ? t('account') : t('signin')}</Link>
        {user && <button onClick={signOut} className="flex min-h-touch items-center rounded-lg px-3 text-left font-semibold hover:bg-surface2">{t('signout')}</button>}
        {demoMode && <div className="pt-2"><DemoSwitcher /></div>}
      </nav></div>}
    </header>
  );
}

export function Footer() {
  const t = useTranslations('nav');
  const cols: [string, [string, string][]][] = [
    ['Product', [['/discover', t('discover')], ['/scan', t('scan')], ['/rewards', t('rewards')], ['/levels', t('levels')]]],
    ['For', [['/for-customers', t('customers')], ['/for-dealers', t('dealers')], ['/how-it-works', t('how')]]],
    ['Help', [['/faq', t('faq')], ['/contact', 'Contact and grievance'], ['/privacy', 'Privacy'], ['/terms', 'Terms']]],
  ];
  return (
    <footer className="mt-12 border-t border-line pb-20 bg-surface2 text-sm">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-4">
        <div><BrandMark /><p className="mt-3 text-mute">Every litre, proven. A concept environment with sample outlets, sample data, and no real SMS or payments.</p></div>
        {cols.map(([h, ls]) => <div key={h}><h2 className="mb-2 font-bold">{h}</h2><ul className="space-y-1">{ls.map(([href, l]) => <li key={href}><Link className="inline-flex min-h-[32px] items-center text-mute hover:text-link hover:underline" href={href}>{l}</Link></li>)}</ul></div>)}
      </div>
    </footer>
  );
}
