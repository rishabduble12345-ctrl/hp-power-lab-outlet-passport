import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
export default getRequestConfig(async () => {
  const c = (await cookies()).get('lang')?.value;
  const locale = c === 'hi' ? 'hi' : 'en';
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
