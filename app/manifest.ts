import type { MetadataRoute } from 'next';

// Makes the app installable ("Add to Home Screen").
// On iPhone, web push only works once the app is installed this way.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cairn',
    short_name: 'Cairn',
    description: 'Tiny habits that stick.',
    start_url: '/today',
    display: 'standalone',
    background_color: '#F4F2EE',
    theme_color: '#2F6B4F',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
