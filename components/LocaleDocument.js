'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function LocaleDocument() {
  const pathname = usePathname() || '/';
  useEffect(() => {
    const english = pathname === '/en' || pathname.startsWith('/en/');
    document.documentElement.lang = english ? 'en' : 'ar';
    document.documentElement.dir = english ? 'ltr' : 'rtl';
    document.documentElement.dataset.locale = english ? 'en' : 'ar';
  }, [pathname]);
  return null;
}
