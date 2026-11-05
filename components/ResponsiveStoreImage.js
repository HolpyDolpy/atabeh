'use client';

export default function ResponsiveStoreImage({
  src,
  srcSet,
  sizes,
  alt,
  loading,
  decoding,
  fetchPriority,
  width,
  height,
  style,
  fallbackSrc,
  ...props
}) {
  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      width={width}
      height={height}
      style={style}
      onError={event => {
        const image = event.currentTarget;
        if (fallbackSrc && image.currentSrc.includes('/cdn-cgi/image/')) {
          image.removeAttribute('srcset');
          image.src = fallbackSrc;
        }
      }}
      {...props}
    />
  );
}
