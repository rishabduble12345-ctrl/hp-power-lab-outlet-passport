import { Doc } from '@/components/prose';
import { Card } from '@/components/ui';
import { claimLabel, claimMeaning, type Level } from '@/lib/claims';
import { BAND_RULES } from '@/lib/rules';
export const metadata = { title: 'What each level means' };
export default function Page() {
  return <Doc title="What each level means" sub="One ladder, used everywhere in the app.">
    {([0, 1, 2, 3, 4] as Level[]).map((l) => <Card key={l} className="flex gap-4 p-4"><div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-4 border-brand text-2xl font-extrabold text-link num">{l}</div><div><h2 className="!mt-0">{claimLabel(l)}</h2><p>{claimMeaning(l)}</p></div></Card>)}
    <h2>Rules we keep</h2>
    <ul><li>Every claim shows its level and its date, for example &ldquo;Pump 3 checked 3 Dec, crew-recorded&rdquo;.</li><li>Only level 4 may ever use the strongest wording, and only while the certificate is approved and in date.</li><li>If an officer finds a nozzle more than 10 ml off in a 5 litre test, it goes back to level 0 until new evidence arrives.</li><li>We never show stars, ratings or an honesty score.</li></ul>
    <h2>Dealer bands (shown to dealers only)</h2>
    <ul>{Object.values(BAND_RULES).map((r) => <li key={r}>{r}</li>)}</ul>
  </Doc>;
}
