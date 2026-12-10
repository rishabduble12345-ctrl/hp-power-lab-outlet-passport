import { Doc } from '@/components/prose';
import { brand } from '@/brand.config';
export const metadata = { title: 'Contact and grievance' };
export default function Page() {
  return <Doc title="Contact and grievance" sub="We answer in plain language, with dates.">
    <h2>Questions</h2><p>Write to <a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a> (a placeholder address in this concept environment).</p>
    <h2>Grievance officer</h2><p>Name: Grievance Officer (sample). Acknowledgement within 3 working days; resolution within 30 days. Data requests such as access, correction or deletion can also be done yourself from the Account page.</p>
    <h2>Pump-level problems</h2><p>Use the &ldquo;Looks short?&rdquo; button or the report form on any outlet page. It reaches the dealer and a person who reviews signals.</p>
  </Doc>;
}
