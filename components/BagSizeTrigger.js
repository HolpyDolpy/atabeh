'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LazyMotion, AnimatePresence, domAnimation, m, useReducedMotion } from 'motion/react';
import ar from '../messages/ar.json';
import en from '../messages/en.json';
import { calculateCarpetPrice, formatShekel } from '../lib/pricing';
import { discountPercent, isAlmostSoldOut } from '../lib/sale';
import { cartItemKey, mergeCartItem, readCart, writeCart } from '../lib/cart';
import { getWhatsAppHref } from './WhatsAppOrderButton';
import { Icon } from './Icons';

const dictionaries = { ar, en };

function priceFor(product, variant) {
  const pricing = calculateCarpetPrice(variant?.size, variant?.price);
  const current = pricing?.total ?? (Number(variant?.price) || 0);
  const oldPricing = Number(product?.compareAt) > Number(variant?.price)
    ? calculateCarpetPrice(variant?.size, product.compareAt)
    : null;
  const old = oldPricing?.total ?? (oldPricing ? Number(product.compareAt) : null);
  return { current, old: Number.isFinite(old) && old > current ? old : null, pricing };
}

function sizeLabel(size, locale) {
  const value = String(size || '').replace(/\*/g, '×').trim();
  if (!value) return locale === 'en' ? 'Size not specified' : 'مقاس غير محدد';
  return /(?:m|م|cm|سم)/i.test(value) ? value : `${value} ${locale === 'en' ? 'm' : 'م'}`;
}

function activeVariants(product) {
  return (Array.isArray(product?.variants) ? product.variants : []).filter(variant => variant?.active !== false);
}

function cheapestAvailable(variants) {
  return variants.filter(variant => Number(variant.stock) > 0).sort((a, b) => Number(a.price) - Number(b.price))[0] || variants[0] || null;
}

function productSnapshot(product) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    image: product.image,
    basePrice: Number(product.basePrice),
    compareAt: product.compareAt == null ? null : Number(product.compareAt),
    variants: activeVariants(product).map(variant => ({
      id: variant.id,
      size: variant.size,
      price: Number(variant.price),
      color: variant.color || '',
      colorHex: variant.colorHex || '#c9b99b',
      pattern: variant.pattern || '',
      stock: Number(variant.stock) || 0,
      active: variant.active !== false
    }))
  };
}

export function makeCartLine(product, variant, quantity = 1) {
  const { current, old, pricing } = priceFor(product, variant);
  return {
    productId: product.id,
    variantId: variant.id,
    quantity,
    productName: product.name,
    productSlug: product.slug,
    image: variant.image || product.image || '',
    size: variant.size || '',
    color: variant.color || '',
    pattern: variant.pattern || '',
    area: pricing?.area,
    pricePerSqM: pricing?.rate ?? Number(variant.price),
    unitPrice: current,
    compareAtTotal: old,
    productSnapshot: productSnapshot(product)
  };
}

function whatsappHref(product, locale) {
  const productUrl = `${window.location.origin}/${locale === 'en' ? 'en/product' : 'product'}/${product.slug}`;
  const text = locale === 'en'
    ? `Hello Manar Al Atabeh Carpets, I need a custom size for ${product.name}.\n${productUrl}`
    : `مرحباً منار العتبة للسجاد، أحتاج مقاساً خاصاً لمنتج ${product.name}.\n${productUrl}`;
  return getWhatsAppHref(text);
}

function useTranslations(locale) {
  const source = dictionaries[locale] || dictionaries.ar;
  return (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, String(value)), source[key] || key);
}

export default function BagSizeTrigger({
  product,
  locale = 'ar',
  className = '',
  children,
  initialVariantId = '',
  replaceItemKey = '',
  onAdded
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const variants = activeVariants(product);
  const t = useTranslations(locale);

  function add(variant, quantity = 1) {
    if (!variant || Number(variant.stock) <= 0) return false;
    const item = makeCartLine(product, variant, quantity);
    const next = mergeCartItem(readCart(), item, replaceItemKey);
    writeCart(next);
    onAdded?.({ item, next });
    window.dispatchEvent(new CustomEvent('atabeh-open-cart', { detail: { trigger: triggerRef.current, item } }));
    return true;
  }

  function handleClick() {
    const onlyVariant = variants.length === 1 ? variants[0] : null;
    if (onlyVariant && Number(onlyVariant.stock) > 0) {
      add(onlyVariant);
      return;
    }
    setOpen(true);
  }

  if (!product) return null;
  return <>
    <button
      ref={triggerRef}
      type="button"
      className={className}
      onClick={handleClick}
      aria-haspopup="dialog"
      aria-expanded={open}
    >
      {children || <><Icon name="bag" size={17}/> {t('cart.chooseSize')}</>}
    </button>
    <BagSizeModal
      product={product}
      locale={locale}
      open={open}
      onClose={() => setOpen(false)}
      onAdd={add}
      initialVariantId={initialVariantId}
      triggerRef={triggerRef}
    />
  </>;
}

function BagSizeModal({ product, locale, open, onClose, onAdd, initialVariantId, triggerRef }) {
  const t = useTranslations(locale);
  const reduced = useReducedMotion();
  const dialogRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const variants = useMemo(() => activeVariants(product), [product]);
  const [selectedId, setSelectedId] = useState(initialVariantId || '');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return undefined;
    const selected = variants.find(variant => variant.id === initialVariantId) || cheapestAvailable(variants);
    setSelectedId(selected?.id || '');
    setQuantity(1);
    const previousOverflow = document.body.style.overflow;
    const restoreTarget = triggerRef.current;
    const backgrounds = [document.getElementById('site-shell'), document.querySelector('[data-cart-drawer]')].filter(Boolean);
    const previousInert = backgrounds.map(element => ({ element, inert: element.inert, ariaHidden: element.getAttribute('aria-hidden') }));
    document.body.style.overflow = 'hidden';
    backgrounds.forEach(element => { element.inert = true; element.setAttribute('aria-hidden', 'true'); });
    const focusable = () => dialogRef.current?.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])') || [];
    const onKeyDown = event => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab') return;
      const elements = [...focusable()];
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => focusable()[0]?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      previousInert.forEach(({ element, inert, ariaHidden }) => {
        element.inert = inert;
        if (ariaHidden == null) element.removeAttribute('aria-hidden'); else element.setAttribute('aria-hidden', ariaHidden);
      });
      document.removeEventListener('keydown', onKeyDown);
      requestAnimationFrame(() => restoreTarget?.focus());
    };
  }, [open, variants, initialVariantId, onClose, triggerRef]);

  if (!mounted || !open) return null;
  const selected = variants.find(variant => variant.id === selectedId) || null;
  const pricing = selected ? priceFor(product, selected) : { current: 0, old: null, pricing: null };
  const maxQuantity = Math.max(1, Math.min(10, Number(selected?.stock) || 1));
  const colors = [...new Map(variants.filter(variant => variant.color).map(variant => [variant.color, variant])).values()];
  const href = whatsappHref(product, locale);
  const productHref = `/${locale === 'en' ? 'en/product' : 'product'}/${product.slug}`;

  function addSelected() {
    if (!selected || Number(selected.stock) <= 0) return;
    if (onAdd(selected, quantity)) onClose();
  }

  function chooseColor(color) {
    const candidate = cheapestAvailable(variants.filter(variant => variant.color === color));
    if (candidate) setSelectedId(candidate.id);
  }

  return createPortal(
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        <m.div
          className="bag-size-backdrop"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? undefined : { opacity: 0 }}
        >
          <m.div
            ref={dialogRef}
            className="bag-size-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-size-title"
            initial={reduced ? false : { opacity: 0, y: 22, scale: .98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 18, scale: .98 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 30 }}
          >
            <div className="bag-size-head">
              <div className="bag-size-product-heading">
                {product.image && <img src={product.image} alt=""/>}
                <div><span className="eyebrow">{t('cart.chooseSize')}</span><h2 id="bag-size-title">{product.name}</h2></div>
              </div>
              <button type="button" className="bag-dialog-close" onClick={onClose} aria-label={t('cart.close')}>×</button>
            </div>
            {variants.length === 0 ? <p className="bag-size-empty" role="status">{t('cart.noVariants')}</p> : <>
              {colors.length > 1 && <div className="bag-size-section"><div className="bag-size-label"><strong>{t('cart.color')}</strong><span>{selected?.color || ''}</span></div><div className="bag-color-swatches">{colors.map(color => <button key={color.color} type="button" className={`bag-color-swatch ${selected?.color === color.color ? 'is-selected' : ''}`} style={{ '--bag-swatch': color.colorHex || '#c9b99b' }} onClick={() => chooseColor(color.color)} aria-label={`${t('cart.color')} ${color.color}`}><span/></button>)}</div></div>}
              <div className="bag-size-section"><div className="bag-size-label"><strong>{t('cart.size')}</strong><span>{selected ? sizeLabel(selected.size, locale) : ''}</span></div><div className="bag-variant-grid">{variants.map(variant => {
                const variantPricing = priceFor(product, variant);
                const available = Number(variant.stock) > 0;
                const low = isAlmostSoldOut(Number(variant.stock));
                const percent = variantPricing.old ? discountPercent(variantPricing.current, variantPricing.old) : null;
                return <button type="button" key={variant.id} className={`bag-variant-chip ${selected?.id === variant.id ? 'is-selected' : ''} ${!available ? 'is-sold-out' : ''}`} disabled={!available} onClick={() => { setSelectedId(variant.id); setQuantity(1); }} aria-label={`${sizeLabel(variant.size, locale)}${!available ? ` — ${t('cart.outOfStock')}` : ''}`}>
                  <span className="bag-variant-top"><b>{sizeLabel(variant.size, locale)}</b>{percent !== null && <em>-{percent}%</em>}</span>
                  <span className="bag-variant-price">{variantPricing.old && <del>{formatShekel(variantPricing.old)}</del>}<strong>{formatShekel(variantPricing.current)}</strong></span>
                  <small>{available ? (low ? t('cart.limited') : t('cart.available')) : t('cart.outOfStock')}</small>
                </button>;
              })}</div></div>
              <div className="bag-size-purchase"><div className="bag-size-label"><strong>{t('cart.quantity')}</strong><span>{selected ? formatShekel(pricing.current * quantity) : ''}</span></div><div className="bag-size-purchase-row"><div className="bag-qty-stepper"><button type="button" disabled={!selected || Number(selected.stock) <= 0 || quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))} aria-label={t('cart.decrease')}>−</button><output aria-live="polite">{quantity}</output><button type="button" disabled={!selected || Number(selected.stock) <= 0 || quantity >= maxQuantity} onClick={() => setQuantity(value => Math.min(maxQuantity, value + 1))} aria-label={t('cart.increase')}>+</button></div><button type="button" className="bag-size-add" disabled={!selected || Number(selected.stock) <= 0} onClick={addSelected}><Icon name="bag" size={18}/>{t('cart.add')}</button></div></div>
              <div className="bag-size-links"><a href={href} target="_blank" rel="noopener noreferrer">{t('cart.whatsapp')}</a><Link href={productHref} onClick={onClose}>{t('cart.details')}</Link><a href={href} target="_blank" rel="noopener noreferrer" className="bag-custom-size">{t('cart.customSize')}</a></div>
            </>}
          </m.div>
        </m.div>
      </AnimatePresence>
    </LazyMotion>,
    document.body
  );
}
