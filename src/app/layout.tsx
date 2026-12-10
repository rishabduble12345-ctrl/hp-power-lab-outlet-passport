import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import './globals.css';
import { Banner, Header, Footer } from '@/components/shell';
import { Assistant } from '@/components/assistant';
import { PwaRegister } from '@/components/pwa';

export const metadata: Metadata = { title: { default: 'HP Power Lab: Outlet Passport', template: '%s · HP Power Lab' }, description: 'Every litre, proven. See what has been checked at a pump, upload your bill and earn sample rewards.', manifest: '/manifest.webmanifest', applicationName: 'HP Power Lab' };
export const viewport: Viewport = { themeColor: '#0A3D91', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale(); const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} /></head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">Skip to content</a>
          <Banner /><Header />
          <main id="main" className="min-h-[60vh]">{children}</main>
          <Footer /><Assistant /><PwaRegister />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
