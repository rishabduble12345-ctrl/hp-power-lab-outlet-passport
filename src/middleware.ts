import { NextResponse, type NextRequest } from 'next/server';
// Double-submit CSRF cookie: every visitor gets one; API writes must echo it in x-csrf-token.
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  if (!req.cookies.get('csrf')) {
    const b = crypto.getRandomValues(new Uint8Array(24));
    res.cookies.set('csrf', btoa(String.fromCharCode(...b)).replace(/[+/=]/g, 'x'), { sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production' });
  }
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|icons|samples).*)'] };
