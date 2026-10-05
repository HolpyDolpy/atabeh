'use client';
import {useEffect, useState} from 'react';

export default function CatalogFilters({children}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 901px)');
    const sync = () => setOpen(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return <details className="catalog-filters" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>تصفية المنتجات <span aria-hidden="true">＋</span></summary>
    {children}
  </details>;
}
