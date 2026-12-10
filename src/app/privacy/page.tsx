import { Doc } from '@/components/prose';
import { CONSENT_TEXT } from '@/server/routes/auth';
export const metadata = { title: 'Privacy' };
export default function Page() {
  return <Doc title="Privacy" sub={`Notice ${CONSENT_TEXT.version}`}>
    <p>This notice follows the spirit of the Digital Personal Data Protection Act, 2023. It is a plain-language summary for a concept environment.</p>
    <ul>{CONSENT_TEXT.points.map((p) => <li key={p}>{p}</li>)}</ul>
    <h2>What we keep, and for how long</h2>
    <ul><li>Phone number: encrypted; a one-way hash is used for lookup. Removed when you delete your account.</li><li>Bill photos: metadata (EXIF, GPS) stripped on upload; deleted automatically after 90 days.</li><li>Bills&apos; extracted fields, points and stamps: kept until you delete your account.</li><li>Dealers never see customer identities.</li></ul>
    <h2>Your choices</h2><ul><li>Download your data or delete your account from the Account page.</li><li>Browse outlets without signing in.</li></ul>
    <p>Questions or complaints: see <a href="/contact">Contact and grievance</a>.</p>
  </Doc>;
}
