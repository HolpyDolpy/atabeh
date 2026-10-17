import Image from 'next/image';

function canUseOptimizer(src) {
  const value = String(src || '');
  // Database-backed media is already compressed and served with immutable CDN
  // caching. Sending it through /_next/image adds another server round-trip and
  // can make a page of product photos stall on a cold deployment.
  if (value.startsWith('/api/media/')) return false;
  return value.startsWith('/') || /^https:\/\/images\.unsplash\.com\//i.test(value) || /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//i.test(value) || /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i.test(value);
}

export default function StoreImage({ src, alt, priority = false, fill = false, sizes, width, height, ...props }) {
  const safeSrc = src || '/images/rug-1.png';
  if (!canUseOptimizer(safeSrc)) {
    return <img src={safeSrc} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : undefined} {...props} />;
  }
  return <Image src={safeSrc} alt={alt} priority={priority} fill={fill} sizes={sizes} width={fill ? undefined : width} height={fill ? undefined : height} {...props} />;
}
