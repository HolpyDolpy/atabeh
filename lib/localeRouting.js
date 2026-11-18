export function isEnglishPath(pathname = '/') {
  return pathname === '/en' || pathname.startsWith('/en/');
}

export function localizedPath(pathname = '/', locale = 'ar', search = '') {
  const value = String(pathname || '/');
  const arabicPath = isEnglishPath(value)
    ? value.replace(/^\/en(?=\/|$)/, '') || '/'
    : value;
  const path = locale === 'en'
    ? (arabicPath === '/' ? '/en' : `/en${arabicPath}`)
    : arabicPath;
  return `${path}${search ? (String(search).startsWith('?') ? search : `?${search}`) : ''}`;
}
