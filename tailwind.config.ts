import type { Config } from 'tailwindcss';
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#0A3D91', 50: '#EAF0FB', 100: '#D3E0F6', 200: '#A8C0EC', 600: '#0A3D91', 700: '#083274', 800: '#062657' },
        signal: { DEFAULT: '#E4002B', 600: '#C00025' },
        ink: { DEFAULT: '#1d1b19', soft: '#57524c' },
        paper: { DEFAULT: '#FAF8F5', 2: '#F1EEE9', 3: '#E4DFD8' },
      },
      borderRadius: { card: '16px' },
      boxShadow: { soft: '0 1px 2px rgba(20,16,10,.06), 0 8px 24px -8px rgba(20,16,10,.12)' },
      minHeight: { touch: '48px' }, minWidth: { touch: '48px' },
      fontFamily: { sans: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
