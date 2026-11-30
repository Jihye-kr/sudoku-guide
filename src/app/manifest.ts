import type { MetadataRoute } from 'next';

// 색은 globals.css의 cream-50 / pink-500과 같아야 한다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'sudoku vs',
    short_name: 'sudoku vs',
    description: '스도쿠를 푸는 방법을 알려주는 길잡이',
    start_url: '/',
    display: 'standalone',
    background_color: '#fdfbe0',
    theme_color: '#fdfbe0',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
