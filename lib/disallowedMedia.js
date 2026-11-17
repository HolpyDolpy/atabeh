const BLOCKED_PROMO_PATHS = new Set([
  '/images/hero.png', '/images/hero.webp',
  '/images/rug-1.png', '/images/rug-1.webp',
  '/images/rug-2.png', '/images/rug-2.webp',
  '/images/rug-3.png', '/images/rug-3.webp',
  '/images/rug-beige.png', '/images/rug-beige.webp',
  '/images/rug-blue.png', '/images/rug-blue.webp',
  '/images/rug-burgundy.png', '/images/rug-burgundy.webp',
  '/images/rug-gray.png', '/images/rug-gray.webp',
  '/videos/hero-a.jpg', '/videos/hero-a.webp',
  '/videos/hero-b.jpg', '/videos/hero-b.webp',
  '/videos/hero-c.jpg', '/videos/hero-c.webp',
  '/videos/hero-loop.mp4', '/videos/hero-loop-mobile.mp4',
]);

const BLOCKED_PROMO_FILE = /(?:^|[/\\])(?:hero(?:-[abc])?|rug-(?:1|2|3|beige|blue|burgundy|gray))(?:\.(?:png|jpe?g|webp|mp4))?$/i;

function pathnameOf(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  try {
    return new URL(source, 'https://atabeh.ps').pathname.toLowerCase();
  } catch {
    return source.split('?')[0].split('#')[0].toLowerCase();
  }
}

export function isBlockedPromotionalMedia(value) {
  const pathname = pathnameOf(value);
  return BLOCKED_PROMO_PATHS.has(pathname) || BLOCKED_PROMO_FILE.test(pathname);
}

export const CLEAN_RUG_FALLBACK = '/images/room-rug-preview.webp';
export const CLEAN_ROOM_FALLBACK = '/images/room-living.webp';
