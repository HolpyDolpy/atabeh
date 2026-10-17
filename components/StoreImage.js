import Image from 'next/image';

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
  const safeSrc = src || '/images/rug-1.png';
  if (!canUseOptimizer(safeSrc)) {
    return <img src={safeSrc} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : undefined} {...props} />;
  }
  return <Image src={safeSrc} alt={alt} priority={priority} fill={fill} sizes={sizes} width={fill ? undefined : width} height={fill ? undefined : height} {...props} />;
}
