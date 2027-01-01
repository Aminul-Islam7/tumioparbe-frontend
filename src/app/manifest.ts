import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tumio Parbe',
    short_name: 'Tumio Parbe',
    description: 'Live Google Meet classrooms, recitation audio studio, and learning platform for kids & teens.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#E6327C',
    icons: [
      {
        src: '/logo.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
