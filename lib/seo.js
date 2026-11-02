// Keep the search canonical stable even when the site builds on a preview Worker.
export const SITE_URL = 'https://atabeh.ps';
export const SITE_NAME = 'Manar Al Atabeh Carpets';
export const SITE_ALTERNATE_NAMES = ['منار العتبة للسجاد والموكيت', 'منار عتبة للسجاد والموكيت', 'شركة منار العتبة للسجاد والموكيت', 'Manar Atabeh Carpets'];
export const BUSINESS_NAME = 'Manar Al Atabeh Carpets';
export const SITE_TITLE = 'Manar Al Atabeh Carpets | منار العتبة للسجاد والموكيت في نابلس';
export const SITE_DESCRIPTION = 'منار العتبة للسجاد والموكيت | Manar Al Atabeh Carpets. سجاد وموكيت في نابلس، بفرعين في شارع يافا وشارع غرناطة. تصفح السجاد حسب النوع والمقاس والسعر.';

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
