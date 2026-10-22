'use client';

import { useState } from 'react';

// Only the editorial room photo is replaceable. The uploaded asset is kept
// separate from the admin-managed category photographs used elsewhere.
export default function HomepageRoomPhoto({fallback='',alt='سجادة في غرفة نوم'}) {
  const desired = '/images/atabeh-bedroom-rug.jpg';
  const [src,setSrc] = useState(desired);
  return <img
    src={src}
    alt={alt}
    loading="lazy"
    decoding="async"
    width={736}
    height={981}
    onError={() => {
      if (src === desired && fallback && fallback !== desired) setSrc(fallback);
    }}
    style={{objectFit:'cover',objectPosition:'center 62%'}}
  />;
}
