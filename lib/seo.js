// Keep the search canonical stable even when the site builds on a preview Worker.
export const SITE_URL = 'https://atabeh.ps';
export const SITE_NAME = 'Manar Al Atabeh Carpets';
export const SITE_ALTERNATE_NAMES = ['منار العتبة للسجاد والموكيت', 'منار عتبة للسجاد والموكيت', 'شركة منار العتبة للسجاد والموكيت', 'Manar Atabeh Carpets'];
export const BUSINESS_NAME = 'Manar Al Atabeh Carpets';
export const SITE_TITLE = 'سجاد نابلس | منار العتبة للسجاد والموكيت | Manar Al Atabeh Carpets';
export const SITE_DESCRIPTION = 'تبحث عن محلات سجاد في نابلس؟ منار العتبة للسجاد والموكيت بفرعين في شارع يافا وشارع غرناطة. شاهد السجاد والمقاسات والأسعار وتواصل مع المعرض.';

export function absoluteUrl(path = '/') {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function cleanDescription(value, fallback = SITE_DESCRIPTION) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  return text.length > 155 ? `${text.slice(0, 152).trim()}…` : text;
}

export function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * Strong, consistent page-level search metadata for Manar Al Atabeh Carpets.
 * Using an absolute title avoids inherited/old-brand title templates on
 * cached pages and makes the official business name explicit to crawlers.
 */
export function brandedPageMetadata({ title, description, path }) {
  const pageTitle = `${title} | ${SITE_NAME}`;
  const pageDescription = cleanDescription(description);
  return {
    title: { absolute: pageTitle },
    description: pageDescription,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'ar_PS',
      siteName: SITE_NAME,
      url: absoluteUrl(path),
      title: pageTitle,
      description: pageDescription,
      images: [{ url: absoluteUrl('/images/room-living.webp'), width: 1200, height: 800, alt: SITE_NAME }]
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description: pageDescription,
      images: [absoluteUrl('/images/room-living.webp')]
    }
  };
}
