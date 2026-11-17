'use client';

import { useEffect, useState } from 'react';

export default function AnnouncementBar({offer}) {
  const [visible, setVisible] = useState(true);
  const dismissKey=`atabeh-announcement-${offer?.id||'none'}`;

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(dismissKey) !== '1');
    } catch {
      // A blocked storage context should not prevent the announcement from rendering.
    }
  }, [dismissKey]);

  function dismiss() {
    setVisible(false);
    try { localStorage.setItem(dismissKey, '1'); } catch { /* no-op */ }
  }

  if (!visible||!offer) return null;

  return <div className="announcement-bar" role="status">
    <div className="container announcement-bar-inner">
      <a href="/sale"><i aria-hidden="true" /> أفضل عرض الآن: خصم حتى <bdi dir="ltr">-{offer.percent}%</bdi>{offer.countdown?` · ${offer.countdown}`:''}</a>
      <button type="button" onClick={dismiss} aria-label="إخفاء التنبيه">×</button>
    </div>
  </div>;
}
