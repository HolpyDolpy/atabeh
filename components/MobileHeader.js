'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import WishlistLink from './WishlistLink';
import LanguageSwitcher from './LanguageSwitcher';

export default function MobileHeader({ categories = [], branches = [] }) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open) menuButtonRef.current?.focus();
  }, [open]);

  const close = () => setOpen(false);

  return <div className="mobile-header-shell">
    <div className="mobile-header-row">
      <Link href="/" className="mobile-header-logo" aria-label="منار العتبة — الصفحة الرئيسية" onClick={close}>
        <StoreImage src="/images/logo.webp" alt="منار العتبة" width={82} height={46} priority sizes="82px" quality={75}/>
      </Link>
      <div className="mobile-header-actions">
        <Link href="/shop" className="mobile-header-action" aria-label="بحث"><Icon name="search" size={20}/></Link>
        <WishlistLink/>
        <Link href="/cart" className="mobile-header-action" aria-label="السلة"><Icon name="bag" size={20}/></Link>
        <button ref={menuButtonRef} type="button" className="mobile-header-action mobile-menu-trigger" onClick={() => setOpen(true)} aria-label="فتح القائمة" aria-expanded={open}>
          <Icon name="menu" size={22}/>
        </button>
      </div>
    </div>
    <div className={`mobile-menu-backdrop ${open ? 'is-open' : ''}`} aria-hidden={!open} onClick={close}/>
    <aside className={`mobile-menu-panel ${open ? 'is-open' : ''}`} aria-label="القائمة الرئيسية" aria-hidden={!open}>
      <div className="mobile-menu-head">
        <LanguageSwitcher/>
        <button type="button" className="mobile-menu-close" onClick={close} aria-label="إغلاق القائمة">×</button>
      </div>
      <nav className="mobile-menu-links" aria-label="روابط المتجر">
        <Link href="/" onClick={close}>الرئيسية</Link>
        <Link href="/shop" onClick={close}>كل السجاد</Link>
        <Link href="/sale" onClick={close}>العروض</Link>
        <details>
          <summary><span>تصفح حسب النوع</span><Icon name="chevron" size={17}/></summary>
          <div className="mobile-menu-category-list">
            {categories.slice(0, 12).map((category) => <Link key={category.slug} href={`/shop?category=${encodeURIComponent(category.slug)}`} onClick={close}>{category.name}</Link>)}
          </div>
        </details>
        <Link href="/guides" onClick={close}>دليل اختيار السجاد</Link>
        <Link href="/contact" onClick={close}>تواصل معنا</Link>
      </nav>
      <div className="mobile-menu-footer">
        <strong>زورونا في نابلس</strong>
        {branches.map((branch) => <Link key={branch.id} href={branch.pagePath} onClick={close}>{branch.name}</Link>)}
        {branches[0]?.telephone && <a href={`tel:${branches[0].telephone}`}>اتصل بنا · {branches[0].phoneDisplay}</a>}
      </div>
    </aside>
  </div>;
}
