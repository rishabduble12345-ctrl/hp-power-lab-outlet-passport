'use client';
import * as React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { cva, type VariantProps } from 'class-variance-authority';
import { CheckCircle2, AlertTriangle, XCircle, Info, CircleDashed, Loader2 } from 'lucide-react';

export const cn = (...a: any[]) => twMerge(clsx(a));

const btn = cva('inline-flex items-center justify-center gap-2 rounded-xl font-semibold min-h-touch px-5 transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none', {
  variants: { v: { primary: 'bg-brand text-white hover:bg-brand-700 shadow-soft', red: 'bg-signal text-white hover:bg-signal-600 shadow-soft', ghost: 'bg-surface2 text-ink hover:bg-line', outline: 'border-2 border-brand text-link hover:bg-brand-soft', plain: 'text-link hover:underline px-2' }, size: { md: 'text-base', sm: 'text-sm min-h-[40px] px-3', lg: 'text-lg min-h-[56px] px-7' } },
  defaultVariants: { v: 'primary', size: 'md' },
});
export function Button({ className, v, size, loading, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof btn> & { loading?: boolean }) {
  return <button className={cn(btn({ v, size }), className)} disabled={p.disabled || loading} {...p}>{loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}</button>;
}
export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('rounded-card bg-surface border border-line shadow-soft', className)} {...p} />;
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cn('w-full min-h-touch rounded-xl border-2 border-line bg-surface px-4 text-base placeholder:text-mute focus:border-brand', className)} {...p} />);
Input.displayName = 'Input';
export const Select = ({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => <select className={cn('min-h-touch rounded-xl border-2 border-line bg-surface px-3 text-base', className)} {...p} />;
export const Textarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn('w-full rounded-xl border-2 border-line bg-surface p-3 text-base placeholder:text-mute focus:border-brand', className)} {...p} />;
export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label className={cn('mb-1 block text-sm font-semibold', className)} {...p} />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton h-5 w-full', className)} aria-hidden />;
export function SkeletonCards({ n = 3 }: { n?: number }) { return <div className="grid gap-3" role="status" aria-label="Loading">{Array.from({ length: n }, (_, i) => <Card key={i} className="p-4 space-y-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="w-full" /><Skeleton className="w-1/2" /></Card>)}</div>; }

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral';
const TONE: Record<Tone, { cls: string; Icon: any }> = {
  ok: { cls: 'bg-okbg text-ok', Icon: CheckCircle2 }, warn: { cls: 'bg-warnbg text-warn', Icon: AlertTriangle }, bad: { cls: 'bg-badbg text-bad', Icon: XCircle },
  info: { cls: 'bg-brand-soft text-link', Icon: Info }, neutral: { cls: 'bg-surface2 text-mute', Icon: CircleDashed },
};
/** Status is never colour alone: icon + text always. */
export function Badge({ tone = 'neutral', children, className, icon = true }: { tone?: Tone; children: React.ReactNode; className?: string; icon?: boolean }) {
  const { cls, Icon } = TONE[tone];
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', cls, className)}>{icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />}{children}</span>;
}
export function Notice({ tone = 'info', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = TONE[tone];
  return <div role={tone === 'bad' ? 'alert' : 'status'} className={cn('flex gap-2 rounded-xl p-3 text-sm', cls, className)}><Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div>{children}</div></div>;
}
export function Tabs({ tabs, value, onChange, label }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void; label?: string }) {
  return <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-xl bg-surface2 p-1">
    {tabs.map((t) => <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)} className={cn('min-h-touch shrink-0 rounded-lg px-4 text-sm font-semibold', value === t.key ? 'bg-surface text-link shadow-soft' : 'text-mute hover:text-ink')}>{t.label}</button>)}
  </div>;
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50', checked ? 'bg-brand' : 'bg-line')}><span className={cn('absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-7' : 'left-1')} /></button>;
}
export function PageTitle({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-mute">{sub}</p>}</div>{right}</div>;
}
export const Container = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('mx-auto w-full max-w-6xl px-4 py-6', className)} {...p} />;
export function ErrorBox({ error, retry }: { error: string; retry?: () => void }) { return <Notice tone="bad">{error}{retry && <button className="ml-2 font-semibold underline" onClick={retry}>Try again</button>}</Notice>; }
