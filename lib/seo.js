export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || 'https://atabeh.ps').replace(/\/$/, '');
export const SITE_NAME = 'Manar Al Atabeh Carpets';
export const SITE_ALTERNATE_NAMES = ['منار العتبة للسجاد والموكيت', 'منار عتبة للسجاد والموكيت', 'عتبة للسجاد'];
export const SITE_TITLE = 'Manar Al Atabeh Carpets | منار العتبة للسجاد والموكيت';
export const SITE_DESCRIPTION = 'Manar Al Atabeh Carpets — منار العتبة للسجاد والموكيت في نابلس، فلسطين. اكتشف السجاد والموكيت بتصاميم ومقاسات متنوعة وتسوق عبر atabeh.ps.';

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
