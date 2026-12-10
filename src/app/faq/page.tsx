import { Doc } from '@/components/prose';
import { claimLabel } from '@/lib/claims';
export const metadata = { title: 'FAQ' };
const L4 = claimLabel(4);
const QA: [string, string][] = [
  ['Is this a real HP service?', 'No. This is a concept environment with invented outlets, sample prices and sample rewards. No real SMS is sent and no payments are taken.'],
  [`Does "${L4}" mean the pump is perfect?`, `It means an approved test-centre certificate covers that nozzle and has not expired. It is level 4 of 5. Every other level has its own plain name and date.`],
  ['What is the 5 litre test?', 'The crew pours 5 litres into a standard measure and notes how many millilitres off it is. The legal tolerance is 25 ml (±0.5%).'],
  ['Why do I see "not recently confirmed"?', 'Amenity and price information older than a couple of days is greyed out, because it may have changed.'],
  ['Do points have cash value?', 'No. Points are sample rewards. They cannot be exchanged for money.'],
  ['What happens if I report "Looks short?"', 'It goes to the dealer and, as a signal, to Watchtower where a named officer decides whether to look. Nobody is fined or named because of one report.'],
  ['Can dealers see who I am?', 'Never. Dealers only see counts and the text of your report.'],
  ['How do I delete my data?', 'Account → Delete my account. You can also download everything first.'],
];
export default function Page() { return <Doc title="Frequently asked questions">{QA.map(([q, a]) => <details key={q} className="rounded-card border border-line bg-surface p-4"><summary className="min-h-touch cursor-pointer font-bold">{q}</summary><p className="mt-2 text-mute">{a}</p></details>)}</Doc>; }
