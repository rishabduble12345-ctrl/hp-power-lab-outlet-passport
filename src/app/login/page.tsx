import { Suspense } from 'react';
import { Container } from '@/components/ui';
import { OtpLogin } from '@/components/otplogin';
import { StaffLogin } from '@/components/stafflogin';
export const metadata = { title: 'Sign in' };
export default function Page() {
  return <Container className="space-y-6"><Suspense><OtpLogin /></Suspense><StaffLogin /></Container>;
}
