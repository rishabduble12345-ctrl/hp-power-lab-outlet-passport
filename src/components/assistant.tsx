'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { MessageCircle, X, Send, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button, Card, Input, cn } from './ui';
import { LevelBadge } from './passport';
import { claimLabel } from '@/lib/claims';

interface Msg { role: 'user' | 'assistant'; content: string; cards?: any[]; actions?: any[]; asOf?: string; used?: string[] }
const SUGGEST = ['Nearest pump with a working toilet and air, independently checked, on the way to Siliguri?', `Is this pump ${claimLabel(4).toLowerCase()}?`, 'What does level 3 mean?'];

export function Assistant() {
  const t = useTranslations('ask'); const lang = useLocale() as 'en' | 'hi'; const path = usePathname();
  const [open, setOpen] = useState(false); const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const outlet = path.match(/^\/(?:o|outlet)\/([^/]+)/)?.[1]?.toUpperCase() ?? null;
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);
  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    const next = [...msgs, { role: 'user' as const, content: q }]; setMsgs(next); setText(''); setBusy(true);
    let where: any = {}; try { where = JSON.parse(localStorage.getItem('pl_where') ?? '{}'); } catch { /* ignore */ }
    try {
      const r = await api('assistant', { body: { messages: next.map((m) => ({ role: m.role, content: m.content })), outlet, city: where.city ?? null, lat: where.lat, lng: where.lng, lang } });
      setMsgs([...next, { role: 'assistant', content: r.reply, cards: r.cards, actions: r.actions, asOf: r.asOf, used: r.used?.map((u: any) => u.name) }]);
    } catch (e: any) { setMsgs([...next, { role: 'assistant', content: e.message }]); } finally { setBusy(false); }
  };
  return (
    <>
      <button data-testid="ask-open" onClick={() => setOpen(true)} className={cn('no-print fixed bottom-4 right-4 z-40 flex min-h-touch items-center gap-2 rounded-full bg-brand px-5 font-semibold text-white shadow-soft hover:bg-brand-700', open && 'hidden')}><MessageCircle className="h-5 w-5" aria-hidden />{t('open')}</button>
      {open && (
        <div role="dialog" aria-label={t('title')} className="no-print fixed inset-x-2 bottom-2 z-50 flex max-h-[80vh] flex-col rounded-card border border-line bg-surface shadow-soft sm:inset-x-auto sm:right-4 sm:w-[400px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3"><div className="flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-signal" aria-hidden />{t('title')}</div><button aria-label="Close assistant" className="grid min-h-touch min-w-touch place-items-center" onClick={() => setOpen(false)}><X /></button></div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {!msgs.length && <div className="space-y-2"><p className="text-sm text-mute">{t('hint')}</p>{SUGGEST.map((s) => <button key={s} onClick={() => send(s)} className="block w-full rounded-xl border border-line p-3 text-left text-sm hover:bg-surface2">{s}</button>)}</div>}
            {msgs.map((m, i) => <div key={i} className={cn('max-w-[92%] rounded-2xl p-3 text-sm', m.role === 'user' ? 'ml-auto bg-brand text-white' : 'bg-surface2')}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.cards?.slice(0, 3).map((c) => <Link key={c.code} href={`/o/${c.code}`} className="mt-2 block rounded-lg bg-surface p-2 hover:bg-bg"><div className="font-semibold">{c.name}</div><LevelBadge level={c.level} date={c.levelDate} /></Link>)}
              {m.actions?.map((a, j) => <Link key={j} href={a.url} className="mt-2 inline-flex"><Button size="sm">Open report form</Button></Link>)}
              {m.asOf && <p className="mt-2 text-[11px] text-mute">Checked live{m.used?.length ? `: ${[...new Set(m.used)].join(', ')}` : ''}</p>}
            </div>)}
            {busy && <div className="skeleton h-10 w-2/3" role="status" aria-label="Thinking" />}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('placeholder')} maxLength={600} aria-label={t('placeholder')} data-testid="ask-input" />
            <Button type="submit" aria-label={t('send')} disabled={busy}><Send className="h-4 w-4" aria-hidden /></Button>
          </form>
        </div>
      )}
    </>
  );
}
