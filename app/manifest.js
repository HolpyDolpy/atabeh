export default function manifest() {
  return {
    name: 'Manar Al Atabeh Carpets',
    short_name: 'Manar Al Atabeh Carpets',
    description: 'Manar Al Atabeh Carpets — سجاد وموكيت في نابلس، فلسطين، بمقاسات جاهزة أو حسب الطلب.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f2ea',
    theme_color: '#6f1718',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/icon-192.png?v=3', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png?v=3', sizes: '512x512', type: 'image/png', purpose: 'any' }
    ]
  };
}
