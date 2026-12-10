import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'HP Power Lab: Outlet Passport', short_name: 'Power Lab', description: 'Every litre, proven.', start_url: '/', display: 'standalone', background_color: '#FAF8F5', theme_color: '#0A3D91', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }], shortcuts: [{ name: 'Scan pump QR', url: '/scan' }, { name: 'Daily close', url: '/dealer/close' }] };
}
