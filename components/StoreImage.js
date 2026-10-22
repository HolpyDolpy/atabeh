import Image from 'next/image';

const OPTIMIZED_STATIC_IMAGES = new Map([
  ['/images/hero.png', '/images/hero.webp'],
  ['/images/rug-1.png', '/images/rug-1.webp'],
  ['/images/rug-2.png', '/images/rug-2.webp'],
  ['/images/rug-3.png', '/images/rug-3.webp'],
  ['/images/rug-beige.png', '/images/rug-beige.webp'],
  ['/images/rug-blue.png', '/images/rug-blue.webp'],
  ['/images/rug-burgundy.png', '/images/rug-burgundy.webp'],
  ['/images/rug-gray.png', '/images/rug-gray.webp']
]);

function canUseOptimizer(src) {
  const value = String(src || '');
  // Database-backed and Blob media are already compressed and CDN-cached.
  // Sending either through /_next/image adds an origin/transform round trip,
  // which increases Fast Origin Transfer and can stall a cold product grid.
  if (value.startsWith('/api/media/')) return false;
  if (/^https:\/\/[^/]+\.(?:public\.)?blob\.vercel-storage\.com\//i.test(value)) return false;
  return value.startsWith('/') || /^https:\/\/images\.unsplash\.com\//i.test(value);
}

export default function StoreImage({ src, alt, priority = false, fill = false, sizes, width, height, ...props }) {
  const originalSrc = String(src || '/images/rug-1.webp');
  const safeSrc = OPTIMIZED_STATIC_IMAGES.get(originalSrc) || originalSrc;
  if (!canUseOptimizer(safeSrc)) {
    return <img src={safeSrc} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'low'} {...props} />;
  }
  return <Image src={safeSrc} alt={alt} priority={priority} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} fill={fill} sizes={sizes} width={fill ? undefined : width} height={fill ? undefined : height} {...props} />;
}
