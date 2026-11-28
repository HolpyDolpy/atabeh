'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import WishlistLink from './WishlistLink';
import LanguageSwitcher from './LanguageSwitcher';
import CartButton from './CartButton';

function CategoryProducts({ category, products, close }) {
  const items = products.filter(product => product.categoryId === category?.id && product.image).slice(0, 6);
  return <>
    <div className="mobile-menu-level-head"><button type="button" className="mobile-menu-back" onClick={() => window.history.back()}><Icon name="arrow" size={18}/> رجوع</button><strong>{category?.name}</strong></div>
    {items.length ? <div className="mobile-menu-product-grid">{items.map(product => <Link prefetch={false} key={product.id} href={`/product/${product.slug}`} onClick={close} className="mobile-menu-product"><StoreImage src={product.image} alt={product.name} fill sizes="45vw" quality={65}/><span>{product.name}</span></Link>)}</div> : <p className="mobile-menu-empty">لا توجد منتجات مصورة لهذا النوع بعد.</p>}
    <Link prefetch={false} className="mobile-menu-all" href={`/shop?category=${encodeURIComponent(category?.slug || '')}`} onClick={close}>عرض كل {category?.name || 'السجاد'} ←</Link>
  </>;
}

export default function MobileHeader({ categories = [], products = [], branches = [] }) {
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState('root');
  const [activeCategory, setActiveCategory] = useState(null);
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') window.history.back();
      if (event.key !== 'Tab') return;
      const focusable = [...document.querySelectorAll('.mobile-menu-panel.is-open a, .mobile-menu-panel.is-open button, .mobile-menu-panel.is-open input')].filter(node => !node.disabled);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const onPopState = event => {
      if (event.state?.atabehMenu && event.state.level === 'category') {
        setLevel('category');
        return;
      }
      if (event.state?.atabehMenu) {
        setLevel('root');
        return;
      }
      setOpen(false);
      setLevel('root');
      setActiveCategory(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('popstate', onPopState);
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('popstate', onPopState);
    };
  }, [open]);

  useEffect(() => {
    if (!open) menuButtonRef.current?.focus();
  }, [open]);

  const openMenu = () => {
    if (open) return;
    setOpen(true);
    window.history.pushState({ atabehMenu: true, level: 'root' }, '', window.location.href);
  };
  const close = () => {
    if (window.history.state?.atabehMenu) window.history.back();
    else setOpen(false);
  };
  const showCategory = category => {
    setActiveCategory(category);
    setLevel('category');
    window.history.pushState({ atabehMenu: true, level: 'category' }, '', window.location.href);
  };

  return <div className="mobile-header-shell">
    <div className="mobile-header-row">
      <Link prefetch={false} href="/" className="mobile-header-logo" aria-label="منار العتبة — الصفحة الرئيسية" onClick={close}>
        <StoreImage src="/images/logo.webp" alt="منار العتبة" width={82} height={46} sizes="82px" quality={75}/>
      </Link>
      <div className="mobile-header-actions">
        <Link prefetch={false} href="/shop" className="mobile-header-action" aria-label="بحث"><Icon name="search" size={20}/></Link>
        <WishlistLink/>
        <CartButton mobile/>
        <button ref={menuButtonRef} type="button" className="mobile-header-action mobile-menu-trigger" onClick={openMenu} aria-label="فتح القائمة" aria-expanded={open}>
          <Icon name="menu" size={22}/>
        </button>
      </div>
    </div>
    <div className={`mobile-menu-backdrop ${open ? 'is-open' : ''}`} aria-hidden={!open} onClick={close}/>
    <aside className={`mobile-menu-panel ${open ? 'is-open' : ''}`} aria-label="القائمة الرئيسية" aria-hidden={!open} inert={!open ? '' : undefined}
      onTouchStart={event => { touchStartX.current = event.changedTouches[0]?.clientX; }}
      onTouchEnd={event => { if (level === 'category' && touchStartX.current !== null && event.changedTouches[0].clientX - touchStartX.current > 60) window.history.back(); touchStartX.current = null; }}>
      <div className="mobile-menu-head">
        <LanguageSwitcher/>
        <button ref={closeButtonRef} type="button" className="mobile-menu-close" onClick={close} aria-label="إغلاق القائمة">×</button>
      </div>
      {level === 'root' ? <>
        <form className="mobile-menu-search" action="/shop" role="search" onSubmit={close}>
          <Icon name="search" size={18}/><input name="q" aria-label="ابحث في السجاد" placeholder="ابحث في السجاد" maxLength={80}/>
        </form>
        <nav className="mobile-menu-links" aria-label="روابط المتجر">
          <Link prefetch={false} href="/" onClick={close}>الرئيسية</Link><Link prefetch={false} href="/shop" onClick={close}>كل السجاد</Link><Link prefetch={false} href="/sale" onClick={close}>العروض</Link>
        </nav>
        <div className="mobile-menu-category-grid" aria-label="تصفح حسب النوع">
          {categories.slice(0, 12).map(category => <button key={category.slug} type="button" onClick={() => showCategory(category)}><span>{category.name}</span>{category.productCount > 0 && <small>{category.productCount} منتج</small>}<Icon name="chevron" size={16}/></button>)}
        </div>
        <div className="mobile-menu-quick-links"><Link prefetch={false} href="/guides/rug-sizes" onClick={close}>دليل المقاسات</Link><Link prefetch={false} href="/contact" onClick={close}>تواصل معنا</Link><Link prefetch={false} href="/shop#room-preview" onClick={close}>شاهدها في غرفتك</Link></div>
      </> : <div className="mobile-menu-category-view"><CategoryProducts category={activeCategory} products={products} close={close}/></div>}
      <div className="mobile-menu-footer">
        <strong>زورونا في نابلس</strong>
        {branches.map(branch => <Link prefetch={false} key={branch.id} href={branch.pagePath} onClick={close}>{branch.name}</Link>)}
        <Link prefetch={false} href="https://wa.me/970599085646" onClick={close}>واتساب · مقاس خاص</Link>
      </div>
    </aside>
  </div>;
}
