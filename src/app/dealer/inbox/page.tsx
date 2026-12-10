'use client';
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api, useApi } from '@/lib/api';
import { Badge, Button, Card, Container, ErrorBox, Notice, PageTitle, SkeletonCards, Textarea } from '@/components/ui';
import { ago } from '@/lib/dates';

export default function Page() {
  const { data, error, reload } = useApi<any>('dealer/inbox'); const [drafts, setDrafts] = useState<Record<string, { text: string; src: string }>>({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('');
  if (error) return <Container><ErrorBox error={error} /></Container>;
  if (!data) return <Container><SkeletonCards n={3} /></Container>;
  const draft = async (id: string) => { setBusy(id); try { const r = await api(`dealer/inbox/${id}/draft`, { body: {} }); setDrafts({ ...drafts, [id]: { text: r.draft, src: r.source } }); } catch (e: any) { setMsg(e.message); } finally { setBusy(''); } };
  const send = async (id: string) => { setBusy(id); try { await api(`dealer/inbox/${id}/reply`, { body: { text: drafts[id].text } }); setMsg('Reply sent.'); const d = { ...drafts }; delete d[id]; setDrafts(d); reload(); } catch (e: any) { setMsg(e.message); } finally { setBusy(''); } };
  return <Container className="max-w-3xl space-y-4"><PageTitle title="Feedback inbox" sub="Reports from customers. You never see who sent them." />
    {msg && <Notice>{msg}</Notice>}
    {data.reports.length === 0 && <Card className="p-5 text-mute">No reports. Nice and quiet.</Card>}
    {data.reports.map((r: any) => <Card key={r.id} className="space-y-3 p-4" data-testid="report-item"><div className="flex items-center justify-between"><h2 className="font-bold">{r.label}{r.nozzle ? ` · pump ${r.nozzle}` : ''}</h2><span className="text-xs text-mute">{ago(r.createdAt)}</span></div>
      <blockquote className="rounded-xl bg-surface2 p-3 text-sm">{r.text || 'No details given.'}</blockquote>
      {r.reply ? <div className="rounded-xl bg-okbg p-3 text-sm text-ok"><b>Your reply</b> ({ago(r.repliedAt)}): {r.reply}</div> : drafts[r.id] ? <div className="space-y-2"><div className="flex items-center gap-2 text-xs text-mute"><Sparkles className="h-3 w-3" aria-hidden />{drafts[r.id].src === 'ai' ? 'AI-drafted' : 'Template draft'}: edit before sending</div><Textarea rows={4} value={drafts[r.id].text} onChange={(e) => setDrafts({ ...drafts, [r.id]: { ...drafts[r.id], text: e.target.value } })} aria-label="Reply" /><div className="flex gap-2"><Button loading={busy === r.id} onClick={() => send(r.id)} data-testid="send-reply">Send reply</Button><Button v="ghost" onClick={() => { const d = { ...drafts }; delete d[r.id]; setDrafts(d); }}>Discard</Button></div></div> : <Button v="outline" loading={busy === r.id} onClick={() => draft(r.id)} data-testid="draft-reply"><Sparkles className="h-4 w-4" aria-hidden />Draft a reply</Button>}</Card>)}
    <Badge tone="info" icon={false}>Customer identities are never shown</Badge></Container>;
}
