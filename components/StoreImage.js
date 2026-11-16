import Image from 'next/image';
import ResponsiveStoreImage from './ResponsiveStoreImage';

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

const RESPONSIVE_WIDTHS = [160, 240, 320, 400, 480, 640, 960, 1280, 1600];

function cloudflareImageUrl(src, width, quality = 75) {
  return `/cdn-cgi/image/width=${width},quality=${quality},format=auto,fit=scale-down${src}`;
}

function canUseOptimizer(src) {
  const value = String(src || '');
  // Database-backed and Blob media are already compressed and CDN-cached.
  // Sending either through /_next/image adds an origin/transform round trip,
  // which increases Fast Origin Transfer and can stall a cold product grid.
  if (value.startsWith('/api/media/')) return false;
  if (/^https:\/\/[^/]+\.(?:public\.)?blob\.vercel-storage\.com\//i.test(value)) return false;
  return value.startsWith('/') || /^https:\/\/images\.unsplash\.com\//i.test(value);
}

export default function StoreImage({ src, alt, priority = false, fill = false, sizes, width, height, quality = 75, ...props }) {
  const originalSrc = String(src || '/images/rug-1.webp');
  const safeSrc = OPTIMIZED_STATIC_IMAGES.get(originalSrc) || originalSrc;
  if (!canUseOptimizer(safeSrc) || safeSrc.startsWith('/images/')) {
    // next/image's fill positioning is not inherited by a plain img.
    // Remote / R2 images must receive explicit dimensions and object-fit.
    const { style, onError, ...imageProps } = props;
    // Cloudflare's /cdn-cgi/image endpoint is available on the deployed edge,
    // but not on a local `next start` preview. Keep local previews on the
    // original asset so visual QA never shows broken images.
    const appUrl=String(process.env.APP_URL||'');
    const localPreview=!appUrl||appUrl.includes('localhost')||appUrl.includes('127.0.0.1');
    const supportsCloudflareResize = process.env.NODE_ENV !== 'development' && !localPreview && (safeSrc.startsWith('/api/media/') || safeSrc.startsWith('/images/'));
    const srcSet = supportsCloudflareResize
      ? RESPONSIVE_WIDTHS.map(width => `${cloudflareImageUrl(safeSrc, width, quality)} ${width}w`).join(', ')
      : undefined;
    const dimensions = fill
      ? { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', maxWidth: '100%' }
      : { maxWidth: '100%', height: 'auto' };
    return <ResponsiveStoreImage
      src={supportsCloudflareResize ? cloudflareImageUrl(safeSrc, 640, quality) : safeSrc}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'low'}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      style={{ ...dimensions, ...style }}
      fallbackSrc={supportsCloudflareResize ? safeSrc : undefined}
      {...imageProps}
    />;
  }
  return <Image src={safeSrc} alt={alt} priority={priority} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} fill={fill} sizes={sizes} width={fill ? undefined : width} height={fill ? undefined : height} {...props} />;
}
