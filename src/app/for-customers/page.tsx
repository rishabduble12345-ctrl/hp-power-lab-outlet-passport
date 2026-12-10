import Link from 'next/link';
import { Doc } from '@/components/prose';
import { Button } from '@/components/ui';
export const metadata = { title: 'For customers' };
export default function Page() {
  return <Doc title="For customers" sub="Browse without signing in. Sign in only to earn.">
    <ul><li><b>Scan the pump QR</b> to see each nozzle&apos;s level and date, today&apos;s prices with an &ldquo;as of&rdquo; time, and amenities confirmed by customers.</li><li><b>Upload your bill</b> and earn sample points. We read the bill, check litres &times; rate = amount, and stamp your Passport.</li><li><b>Confirm amenities</b> (&ldquo;Toilet usable? yes or no&rdquo;). Two independent confirmations make it customer-confirmed.</li><li><b>&ldquo;Looks short?&rdquo;</b> is a gentle signal to the dealer and to a person who reviews it. It is never an accusation.</li><li><b>Your data:</b> download it or delete your account any time. We never ask for ID or bank details.</li></ul>
    <div className="flex gap-3"><Link href="/discover"><Button>Find a pump</Button></Link><Link href="/rewards"><Button v="outline">See sample rewards</Button></Link></div>
  </Doc>;
}
