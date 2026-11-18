'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

function englishPath(pathname) {
  return pathname === '/' ? '/en' : `/en${pathname}`;
}

function arabicPath(pathname) {
  const value = pathname.replace(/^\/en(?=\/|$)/, '');
  return value || '/';
}

export default function LanguageSwitcher() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const english = pathname === '/en' || pathname.startsWith('/en/');
  useEffect(() => {
    document.cookie = `atabeh_locale=${english ? 'en' : 'ar'}; Max-Age=31536000; Path=/; SameSite=Lax`;
  }, [english]);
  function toggle() {
    const next = english ? arabicPath(pathname) : englishPath(pathname);
    document.cookie = `atabeh_locale=${english ? 'ar' : 'en'}; Max-Age=31536000; Path=/; SameSite=Lax`;
    router.push(next);
  }
  return <button type="button" className="language-switcher" onClick={toggle} aria-label={english ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}><span>العربية</span><i aria-hidden="true">/</i><span>English</span></button>;
}
