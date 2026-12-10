import type { Config } from 'tailwindcss';
const v = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { bg: v('bg'), surface: v('surface'), surface2: v('surface2'), ink: v('ink'), mute: v('mute'), line: v('line'), link: v('link'), brand: { DEFAULT: '#0A3D91', 700: '#083274', 800: '#062657', soft: v('brandsoft') }, signal: { DEFAULT: '#E4002B', 600: '#C00025' },
        ok: v('ok'), warn: v('warn'), bad: v('bad'), okbg: v('okbg'), warnbg: v('warnbg'), badbg: v('badbg') },
      borderRadius: { card: '16px' }, boxShadow: { soft: '0 1px 2px rgba(20,16,10,.06), 0 10px 28px -10px rgba(20,16,10,.16)' },
      minHeight: { touch: '48px' }, minWidth: { touch: '48px' },
      fontFamily: { sans: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
