import Link from 'next/link';
import { Doc } from '@/components/prose';
import { Button } from '@/components/ui';
import { fact } from '@/lib/facts';
export const metadata = { title: 'For dealers' };
export default function Page() {
  return <Doc title="For dealers" sub="Prove your daily 5 litre test in under 60 seconds.">
    <ul><li><b>Daily close:</b> a big stepper per nozzle, a water-probe tick per tank, a fault tap per charger. Works offline and syncs.</li><li><b>Fair by design:</b> you have 10 minutes to edit, then the close locks with an audit trail.</li><li><b>Proof dashboard:</b> your level per nozzle, what is needed for the next level, and a button to request an independent check.</li><li><b>Safe harbour:</b> switch &ldquo;Out of service: self-reported&rdquo; on and customers see Out of service, not a fault.</li><li><b>Live status:</b> toggles with auto-expiry, and the gap between what you declare and what customers confirm.</li><li><b>Inbox:</b> reports without customer identities, with AI-drafted replies you edit before sending. Printable QR posters per outlet and pump.</li></ul>
    <p><b>Getting to the top level:</b> {fact('testCentre').text}</p>
    <p className="text-xs text-mute">Source: {fact('testCentre').source}</p>
    <p>Watchtower ranks where officers look first. It never fines or suspends anyone, and a named officer reviews every alert.</p>
    <div className="flex gap-3"><Link href="/dealer"><Button>Open the dealer portal</Button></Link><Link href="/login"><Button v="outline">Sign in with an invite code</Button></Link></div>
  </Doc>;
}
