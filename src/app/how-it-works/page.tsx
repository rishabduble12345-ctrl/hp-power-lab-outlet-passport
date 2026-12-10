import { Doc } from '@/components/prose';
import { Card } from '@/components/ui';
import { Ladder } from '@/components/passport';
export const metadata = { title: 'How it works' };
const steps = [
  ['1. The crew tests', 'Every day the pump crew runs the 5 litre test on each nozzle and enters how many millilitres off it was. Closing the day takes under a minute and works offline.'],
  ['2. The system lines up', 'Sales and tank data from the outlet system is compared with the crew record. When 27 of the last 30 days have data, the outlet qualifies.'],
  ['3. An officer visits', 'HP officers decide where to look first from a ranked list, plus a random pick: 1 in 10 visits is random. A named officer reviews every alert before anyone is sent.'],
  ['4. A test centre certifies a nozzle', 'A test centre uploads a certificate per nozzle. An admin approves it. Only then does the top level appear, with its expiry date.'],
  ['5. You see the result', 'Scan the QR on the pump. You see each nozzle, its level and the date. Upload your bill and confirm amenities to earn sample points.'],
];
export default function Page() {
  return <Doc title="How it works" sub="Plain dates, plain words, no scores.">
    {steps.map(([h, p]) => <Card key={h} className="p-4"><h2 className="!mt-0">{h}</h2><p>{p}</p></Card>)}
    <h2>The ladder</h2><Ladder />
    <p>Watchtower only ranks where to look. Nothing in it fines, suspends or shames anyone. See <a href="/levels">what each level means</a>.</p>
  </Doc>;
}
