// Keep the search canonical stable even when the site builds on a preview Worker.
export const SITE_URL = 'https://atabeh.ps';
export const SITE_NAME = 'Manar Al Atabeh Carpets';
export const SITE_ALTERNATE_NAMES = ['منار عتبة للسجاد والموكيت', 'عتبة للسجاد', 'Atabeh'];
export const BUSINESS_NAME = 'Manar Al Atabeh Carpets';
export const SITE_TITLE = 'Manar Al Atabeh Carpets | منار عتبة للسجاد والموكيت';
export const SITE_DESCRIPTION = 'Manar Al Atabeh Carpets — منار عتبة للسجاد والموكيت في نابلس، فلسطين. اكتشف السجاد والموكيت والمقاسات والتصاميم المتاحة وتسوّق عبر atabeh.ps.';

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
