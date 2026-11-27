'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { discountPercent, isOnSale } from '../lib/sale';
import { Icon } from './Icons';
import StoreImage from './StoreImage';

function priceLabel(value) {
  const price = Number(value);
  return Number.isFinite(price) ? `${Math.round(price)} ₪` : '';
}

export default function MegaMenu({ categories = [], products = [] }) {
  const [open, setOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState(categories[0]?.slug || '');
  const closeTimer = useRef(null);
  const openTimer = useRef(null);
  const categoryRefs = useRef([]);
  const triggerRef = useRef(null);

  const activeCategory = categories.find(category => category.slug === activeSlug) || categories[0] || null;
  const activeProducts = useMemo(() => products
    .filter(product => product.categoryId === activeCategory?.id)
    .filter(product => product.image)
    .slice(0, 6), [activeCategory, products]);

  useEffect(() => () => {
    window.clearTimeout(closeTimer.current);
    window.clearTimeout(openTimer.current);
  }, []);
  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape' || !open) return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const scheduleOpen = () => {
    cancelClose();
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setOpen(true), 120);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 180);
  };
  const close = () => {
    cancelClose();
    setOpen(false);
  };
  const selectCategory = (category, focus = false) => {
    setActiveSlug(category.slug);
    if (focus) window.requestAnimationFrame(() => categoryRefs.current.find(node => node?.dataset.slug === category.slug)?.focus());
  };
  const moveCategory = event => {
    const index = categories.findIndex(category => category.slug === activeSlug);
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? categories.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + categories.length) % categories.length;
    const next = categories[nextIndex];
    if (next) selectCategory(next, true);
  };

  return <div className="showroom-mega" onMouseEnter={scheduleOpen} onMouseLeave={scheduleClose} onFocus={scheduleOpen}>
    <button
      type="button"
      ref={triggerRef}
      className="showroom-mega-trigger"
      aria-expanded={open}
      aria-controls="showroom-mega-panel"
      aria-label="فتح قائمة الأقسام"
      onClick={() => setOpen(value => !value)}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' && !open) {
          event.preventDefault();
          setOpen(true);
          window.setTimeout(() => categoryRefs.current[0]?.focus(), 0);
        }
      }}
    >
      <Icon name="grid" size={17}/><span>كل الأقسام</span><Icon name="chevron" size={14} className="showroom-mega-chevron"/>
    </button>
    {open && <>
      <button type="button" className="showroom-mega-scrim" aria-label="إغلاق القائمة" onClick={close}/>
      <div id="showroom-mega-panel" className="showroom-mega-panel" role="dialog" aria-label="تشكيلات السجاد" data-testid="showroom-mega-panel" onMouseEnter={cancelClose} onMouseLeave={scheduleClose}>
        <div className="showroom-mega-categories" role="listbox" aria-label="أنواع السجاد">
          <div className="showroom-mega-heading"><span>تصفح حسب النوع</span><Link href="/shop" prefetch={false} onClick={close}>كل السجاد ←</Link></div>
          {categories.map((category, index) => {
            const categoryProducts = products.filter(product => product.categoryId === category.id);
            const hasNew = categoryProducts.some(product => product.isNew);
            return <button type="button" key={category.slug} ref={node => { categoryRefs.current[index] = node; }} data-slug={category.slug} className={`showroom-category-option ${activeCategory?.slug === category.slug ? 'is-active' : ''}`} role="option" aria-selected={activeCategory?.slug === category.slug} onClick={() => selectCategory(category)} onKeyDown={moveCategory}>
              <span>{category.name}</span><small>{category.productCount > 0 ? `${category.productCount} منتج` : ''}{hasNew ? ' · جديد' : ''}</small>
            </button>;
          })}
        </div>

        <div className="showroom-mega-products">
          <div className="showroom-mega-heading"><span>{activeCategory ? `مختارات ${activeCategory.name}` : 'مختاراتنا'}</span>{activeCategory && <Link href={`/shop?category=${encodeURIComponent(activeCategory.slug)}`} prefetch={false} onClick={close}>تصفح الكل ←</Link>}</div>
          {activeProducts.length > 0 ? <div className="showroom-product-grid">
            {activeProducts.map((product, index) => {
              const sale = isOnSale(product);
              const discount = sale ? discountPercent(product.basePrice, product.compareAt) : null;
              return <Link key={product.id} href={`/product/${product.slug}`} prefetch={false} className={`showroom-product-tile ${index === 0 ? 'is-featured' : ''}`} onClick={close}>
                <StoreImage src={product.image} alt={product.name} fill sizes="(max-width: 1100px) 18vw, 205px" quality={68}/>
                {discount && <b className="showroom-product-sale">-{discount}%</b>}
                <span><small>{product.category?.name || 'من تشكيلتنا'}</small><strong>{product.name}</strong><em>{sale && <del>{priceLabel(product.compareAt)}</del>}من {priceLabel(product.basePrice)}</em></span>
              </Link>;
            })}
          </div> : <div className="showroom-products-empty">لا توجد مختارات مصورة لهذا النوع بعد. <Link href={`/shop?category=${encodeURIComponent(activeCategory?.slug || '')}`} prefetch={false} onClick={close}>تصفح المتجر ←</Link></div>}
        </div>

        {activeCategory && (activeCategory.image || activeProducts[0]?.image) && <div className="showroom-mega-feature">
          <StoreImage src={activeCategory.image || activeProducts[0].image} alt="" fill sizes="320px" quality={68}/>
          <div><small>صالة العرض</small><strong>تشكيلة {activeCategory.name}</strong><Link href={`/shop?category=${encodeURIComponent(activeCategory.slug)}`} prefetch={false} onClick={close}>تصفح الكل <span aria-hidden="true">←</span></Link></div>
        </div>}

        <div className="showroom-mega-shortcuts" aria-label="اختصارات">
          <Link href="/guides/rug-sizes" prefetch={false} onClick={close}>المقاسات</Link>
          <Link href="/shop?room=living" prefetch={false} onClick={close}>غرفة المعيشة</Link>
          <Link href="/shop?filter=color" prefetch={false} onClick={close}><i aria-hidden="true"/><i aria-hidden="true"/><i aria-hidden="true"/>الألوان</Link>
          <Link href="/sale" prefetch={false} onClick={close}>العروض</Link>
          <Link href="/shop#room-preview" prefetch={false} onClick={close}>شاهدها في غرفتك</Link>
        </div>
      </div>
    </>}
  </div>;
}
