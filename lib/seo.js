export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || 'https://atabeh.ps').replace(/\/$/, '');
export const SITE_NAME = 'عتبة للسجاد | Atabeh Royal Carpet';
export const SITE_TITLE = 'عتبة للسجاد | سجاد وموكيت بمقاسات مخصصة في فلسطين';
export const SITE_DESCRIPTION = 'اكتشف تشكيلة عتبة للسجاد من السجاد والموكيت بتصاميم عصرية وكلاسيكية ومقاسات جاهزة أو حسب الطلب. اختر اللون والنقشة وشاهد السعر قبل الطلب.';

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
