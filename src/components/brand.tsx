import Link from 'next/link';
import { brand } from '@/brand.config';
/** Text wordmark only. Replace via brand.config.ts when official assets are available. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`} aria-label={`${brand.wordmark.join(' ')} ${brand.product}, home`}>
      {brand.logoSrc ? <img src={brand.logoSrc} alt="" className="h-8" /> : <span className="grid h-9 w-9 place-items-center rounded-lg bg-signal text-lg text-white shadow-soft">{brand.wordmark[0]}</span>}{' '}
      <span className="text-lg leading-none text-link">{brand.wordmark[1]}{' '}<span className="block text-[10px] font-semibold uppercase tracking-widest text-mute">{brand.product}</span></span>
    </Link>
  );
}
