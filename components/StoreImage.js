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

const RESPONSIVE_WIDTHS = [320, 480, 640, 960, 1280, 1600];

function cloudflareImageUrl(src, width) {
  return `/cdn-cgi/image/width=${width},quality=80,format=auto,fit=scale-down${src}`;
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

export default function StoreImage({ src, alt, priority = false, fill = false, sizes, width, height, ...props }) {
  const originalSrc = String(src || '/images/rug-1.webp');
  const safeSrc = OPTIMIZED_STATIC_IMAGES.get(originalSrc) || originalSrc;
  if (!canUseOptimizer(safeSrc)) {
    // next/image's fill positioning is not inherited by a plain img.
    // Remote / R2 images must receive explicit dimensions and object-fit.
    const { style, onError, ...imageProps } = props;
    const supportsCloudflareResize = safeSrc.startsWith('/api/media/');
    const srcSet = supportsCloudflareResize
      ? RESPONSIVE_WIDTHS.map(width => `${cloudflareImageUrl(safeSrc, width)} ${width}w`).join(', ')
      : undefined;
    const dimensions = fill
      ? { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', maxWidth: '100%' }
      : { maxWidth: '100%', height: 'auto' };
    return <img
      src={supportsCloudflareResize ? cloudflareImageUrl(safeSrc, 640) : safeSrc}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'low'}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      style={{ ...dimensions, ...style }}
      onError={event => {
        const image = event.currentTarget;
        if (supportsCloudflareResize && image.currentSrc.includes('/cdn-cgi/image/')) {
          image.removeAttribute('srcset');
          image.src = safeSrc;
        }
        onError?.(event);
      }}
      {...imageProps}
    />;
  }
  return <Image src={safeSrc} alt={alt} priority={priority} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} fill={fill} sizes={sizes} width={fill ? undefined : width} height={fill ? undefined : height} {...props} />;
}
