/**
 * One swappable design-tokens file. Tailwind reads the CSS variables in globals.css; this file is the readable reference
 * the /styleguide page renders, so a new brand can change values in one place.
 */
export const tokens = {
  color: {
    primary: '#0A3D91', primary700: '#083274', primary800: '#062657', accent: '#E4002B',
    surface: '#FFFFFF', surface2: 'warm grey 100', bg: 'light blue-grey',
    ok: '#0B6E37', warn: '#8A4F00', bad: '#B00020',
  },
  radius: { card: '16px', control: '14px', pill: '999px' },
  space: 'base 8 pt grid (4, 8, 12, 16, 24, 32)',
  touchTarget: '48 px minimum',
  font: { latin: 'Inter / system UI', devanagari: 'Noto Sans Devanagari' },
  motion: 'restrained: 150 to 300 ms ease-out; stamps land once; honours prefers-reduced-motion',
} as const;
