'use client';

import { useEffect, useState } from 'react';

const DISMISS_KEY = 'atabeh-announcement-dismissed';

export default function AnnouncementBar() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(DISMISS_KEY) !== '1');
    } catch {
      // A blocked storage context should not prevent the announcement from rendering.
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* no-op */ }
  }

  if (!visible) return null;

  return <div className="announcement-bar" role="status">
    <div className="container announcement-bar-inner">
      <span><i aria-hidden="true" /> توصيل داخل فلسطين · الرسوم حسب منطقة التوصيل</span>
      <button type="button" onClick={dismiss} aria-label="إخفاء التنبيه">×</button>
    </div>
  </div>;
}
