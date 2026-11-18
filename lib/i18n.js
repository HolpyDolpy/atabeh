import ar from '../messages/ar.json';
import en from '../messages/en.json';
export { isEnglishPath, localizedPath } from './localeRouting.js';

export const locales = ['ar', 'en'];
export const defaultLocale = 'ar';
export const dictionaries = { ar, en };

export function getDictionary(locale = defaultLocale) {
  return dictionaries[locale] || dictionaries[defaultLocale];
}
