export default function manifest() {
  return {
    name: 'عتبة للسجاد | Atabeh Royal Carpet',
    short_name: 'عتبة للسجاد',
    description: 'سجاد وموكيت بمقاسات جاهزة أو حسب الطلب.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f2ea',
    theme_color: '#6f1718',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
    ]
  };
}
