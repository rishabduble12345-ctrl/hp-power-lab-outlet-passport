import { Badge, Button, Card, Container, Notice, PageTitle } from '@/components/ui';
import { Stamp, Ladder } from '@/components/passport';
import { AmenityIcon } from '@/components/amenities';
import { tokens } from '@/design-tokens';
import { claimLabel, LEVELS } from '@/lib/claims';
import { fact } from '@/lib/facts';
export const metadata = { title: 'Styleguide' };

const SW = [['Primary', 'bg-brand'], ['Primary 700', 'bg-brand-700'], ['Accent', 'bg-signal'], ['Surface', 'bg-surface border border-line'], ['Surface 2', 'bg-surface2'], ['OK', 'bg-ok'], ['Warn', 'bg-warn'], ['Bad', 'bg-bad']] as const;
export default function Page() {
  return <Container className="space-y-6">
    <PageTitle title="Styleguide" sub="The building blocks, in one place, so every screen looks like the same product." />
    <section aria-labelledby="sg-color"><h2 id="sg-color" className="mb-2 text-xl font-bold">Colour</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{SW.map(([n, c]) => <li key={n}><div className={`h-14 rounded-card ${c}`} aria-hidden /><div className="mt-1 text-sm font-semibold">{n}</div></li>)}</ul>
      <p className="mt-2 text-sm text-mute">Status colours are always paired with an icon and words, never colour alone.</p></section>
    <section aria-labelledby="sg-type"><h2 id="sg-type" className="mb-2 text-xl font-bold">Type</h2>
      <Card className="space-y-2 p-5"><div className="text-4xl font-extrabold">Every litre, proven.</div><div className="text-xl font-bold">Heading two</div><p>Body text is plain and specific. It shows dates, not adjectives.</p><div className="num text-3xl font-extrabold">₹103.44 <span className="text-base font-normal text-mute">per litre, as of 10 Dec</span></div><p lang="hi">हर लीटर, प्रमाण के साथ।</p></Card></section>
    <section aria-labelledby="sg-ctl"><h2 id="sg-ctl" className="mb-2 text-xl font-bold">Controls (48 px touch targets)</h2>
      <Card className="flex flex-wrap items-center gap-3 p-5"><Button>Primary</Button><Button v="outline">Outline</Button><Button v="ghost">Ghost</Button><Button disabled>Disabled</Button><Badge tone="ok">Green</Badge><Badge tone="warn">Amber</Badge><Badge tone="bad">Red</Badge><Badge tone="info">Info</Badge></Card></section>
    <section aria-labelledby="sg-lad"><h2 id="sg-lad" className="mb-2 text-xl font-bold">The claims ladder</h2>
      <Ladder level={3} date="2026-12-03" />
      <ul className="mt-2 flex flex-wrap gap-2">{LEVELS.map((l) => <li key={l}><Badge tone="neutral" icon={false}>{l}: {claimLabel(l)}</Badge></li>)}</ul></section>
    <section aria-labelledby="sg-stamp"><h2 id="sg-stamp" className="mb-2 text-xl font-bold">Passport stamps</h2>
      <Card className="flex flex-wrap items-center gap-6 p-5"><Stamp date="2026-12-03" label="PUMP 3" sub={claimLabel(1).toUpperCase()} size={96} tone="blue" /><Stamp date="2026-12-10" label="KOL-01" sub={claimLabel(3).slice(0, 14).toUpperCase()} size={96} tone="red" /><Stamp date="2026-12-10" label="DEL-01" sub={claimLabel(4).toUpperCase()} size={96} tone="red" /></Card></section>
    <section aria-labelledby="sg-am"><h2 id="sg-am" className="mb-2 text-xl font-bold">Amenity icons</h2>
      <Card className="flex flex-wrap gap-4 p-5">{['toilet', 'air', 'food', 'atm', 'ev', 'wheelchair', 'solar', 'women_run'].map((k) => <span key={k} className="inline-flex items-center gap-2 text-sm"><AmenityIcon k={k} live label={k} />{k}</span>)}</Card></section>
    <section aria-labelledby="sg-notice"><h2 id="sg-notice" className="mb-2 text-xl font-bold">Notices and facts</h2>
      <Notice>{fact('tolerance').text}</Notice><p className="mt-1 text-xs text-mute">Source: {fact('tolerance').source}</p></section>
    <section aria-labelledby="sg-tok"><h2 id="sg-tok" className="mb-2 text-xl font-bold">Tokens</h2>
      <Card className="p-5"><pre tabIndex={0} aria-label="Design tokens" className="overflow-x-auto text-xs">{JSON.stringify(tokens, null, 2)}</pre></Card></section>
  </Container>;
}
