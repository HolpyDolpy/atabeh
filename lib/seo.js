// Keep the search canonical stable even when the site builds on a preview Worker.
export const SITE_URL = 'https://atabeh.ps';
export const SITE_NAME = 'Atabeh';
export const SITE_ALTERNATE_NAMES = ['عتبة للسجاد', 'Atabeh Royal Carpet', 'منار عتبة للسجاد والموكيت'];
export const BUSINESS_NAME = 'Manar Atabeh Carpets';
export const SITE_TITLE = 'عتبة للسجاد والموكيت | Atabeh – منار عتبة';
export const SITE_DESCRIPTION = 'اكتشف تشكيلة عتبة من السجاد والموكيت بتصاميم عصرية وكلاسيكية ومقاسات متعددة. تصفح المنتجات والعروض واختر المقاس المناسب قبل الطلب في فلسطين.';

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
