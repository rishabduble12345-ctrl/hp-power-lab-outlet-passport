'use client';
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge, Button, Card, ErrorBox } from './ui';

/** Runs an agent endpoint on demand and shows its draft. Agents here only draft or summarise; a person always acts. */
export function AgentBox({ title, hint, label, path, body, method = 'POST', testid }: { title: string; hint: string; label: string; path: string; body?: any; method?: 'POST' | 'GET'; testid?: string }) {
  const [out, setOut] = useState<{ text: string; mode: string } | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); setErr(''); try { setOut(await api(path, method === 'GET' ? { method: 'GET' } : { body: body ?? {} })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <Card className="space-y-2 p-4" data-testid={testid}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-link" aria-hidden />{title}</h2><p className="text-sm text-mute">{hint}</p></div><Button size="sm" v="outline" onClick={run} loading={busy}>{label}</Button></div>
      {err && <ErrorBox error={err} />}
      {out && <div className="space-y-1"><Badge tone="info" icon={false}>{out.mode === 'anthropic' ? 'AI draft' : 'Scripted draft'} · you decide</Badge><p className="whitespace-pre-wrap rounded-xl bg-surface2 p-3 text-sm" data-testid="agent-text">{out.text}</p></div>}
    </Card>
  );
}
