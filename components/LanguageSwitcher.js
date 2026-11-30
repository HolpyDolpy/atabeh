'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from './Icons';
import { isEnglishPath, localizedPath } from '../lib/localeRouting';

export default function LanguageSwitcher({ className = '' }) {
  const pathname = usePathname() || '/';
  const [search, setSearch] = useState('');
  const english = isEnglishPath(pathname);
  const arabicHref = localizedPath(pathname, 'ar', search);
  const englishHref = localizedPath(pathname, 'en', search);

  const saveLocale = useCallback((locale) => {
    document.cookie = `atabeh_locale=${locale}; Max-Age=31536000; Path=/; SameSite=Lax`;
    try {
      sessionStorage.setItem('atabeh_locale_scroll', String(window.scrollY || 0));
    } catch {}
  }, []);

  useEffect(() => {
    setSearch(window.location.search || '');
    saveLocale(english ? 'en' : 'ar');
    let frame;
    try {
      const stored = sessionStorage.getItem('atabeh_locale_scroll');
      if (stored && Number(stored) > 0) {
        frame = requestAnimationFrame(() => window.scrollTo({ top: Number(stored), behavior: 'auto' }));
        sessionStorage.removeItem('atabeh_locale_scroll');
      }
    } catch {}
    return () => frame && cancelAnimationFrame(frame);
  }, [english, pathname, saveLocale]);

  const linkProps = (locale) => ({
    scroll: false,
    onClick: () => saveLocale(locale)
  });

  return <details className={`language-switcher ${className}`.trim()}>
    <summary aria-label={english ? 'التبديل إلى العربية' : 'Switch to English'}>
      <span>{english ? 'ع' : 'EN'}</span>
      <Icon name="chevron" size={13} />
    </summary>
    <div className="language-switcher-menu" role="menu">
      <Link prefetch={false} href={arabicHref} className={!english ? 'is-active' : ''} {...linkProps('ar')} role="menuitem"><span>العربية</span>{!english && <b aria-label="اللغة الحالية">✓</b>}</Link>
      <Link prefetch={false} href={englishHref} className={english ? 'is-active' : ''} {...linkProps('en')} role="menuitem"><span>English</span>{english && <b aria-label="Current language">✓</b>}</Link>
    </div>
  </details>;
}
