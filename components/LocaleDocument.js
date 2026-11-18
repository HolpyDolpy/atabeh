'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { isEnglishPath } from '../lib/localeRouting';

const INITIAL_LOCALE_SCRIPT = `(() => {
  const english = /^\\/en(?:\\/|$)/.test(window.location.pathname);
  const root = document.documentElement;
  root.lang = english ? 'en' : 'ar';
  root.dir = english ? 'ltr' : 'rtl';
  root.dataset.locale = english ? 'en' : 'ar';
})();`;

export default function LocaleDocument() {
  const pathname = usePathname() || '/';
  useEffect(() => {
    const english = isEnglishPath(pathname);
    document.documentElement.lang = english ? 'en' : 'ar';
    document.documentElement.dir = english ? 'ltr' : 'rtl';
    document.documentElement.dataset.locale = english ? 'en' : 'ar';
  }, [pathname]);
  return <script id="atabeh-locale-init" dangerouslySetInnerHTML={{ __html: INITIAL_LOCALE_SCRIPT }} />;
}
