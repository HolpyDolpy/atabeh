'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import ar from '../messages/ar.json';
import { cartCount, cartItemKey, cartSavings, cartSubtotal, FREE_SHIPPING_THRESHOLD, readCart, writeCart } from '../lib/cart';
import BagSizeTrigger from './BagSizeTrigger';
import { Icon } from './Icons';

function money(value) {
  return `${Math.round(Number(value) || 0)} ₪`;
}

export default function CartDrawer() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const closeButtonRef = useRef(null);
  const restoreRef = useRef(null);
  const t = (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, String(value)), ar[key] || key);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const sync = () => setItems(readCart());
    const openDrawer = event => {
      restoreRef.current = event.detail?.trigger || document.activeElement;
      sync();
      setOpen(true);
    };
    sync();
    window.addEventListener('atabeh-cart-updated', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('atabeh-open-cart', openDrawer);
    return () => {
      window.removeEventListener('atabeh-cart-updated', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('atabeh-open-cart', openDrawer);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const shell = document.getElementById('site-shell');
    const previousOverflow = document.body.style.overflow;
    const previousInert = shell?.inert;
    document.body.style.overflow = 'hidden';
    if (shell) shell.inert = true;
    const onKeyDown = event => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); return; }
      if (event.key !== 'Tab') return;
      const root = document.querySelector('[data-cart-drawer]');
      const focusable = root ? [...root.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')] : [];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      if (shell) shell.inert = previousInert;
      document.removeEventListener('keydown', onKeyDown);
      requestAnimationFrame(() => restoreRef.current?.focus?.());
    };
  }, [open]);

  if (!mounted) return null;

  const subtotal = cartSubtotal(items);
  const savings = cartSavings(items);
  const progress = Math.min(100, subtotal / FREE_SHIPPING_THRESHOLD * 100);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  function close() { setOpen(false); }
  function updateQuantity(item, delta) {
    const next = items.map(current => current === item ? { ...current, quantity: Math.max(1, Math.min(10, (Number(current.quantity) || 1) + delta)) } : current);
    setItems(next);
    writeCart(next);
  }
  function removeItem(item) {
    const next = items.filter(current => cartItemKey(current) !== cartItemKey(item));
    setItems(next);
    writeCart(next);
  }

  return createPortal(
    <div className={`cart-drawer-layer ${open ? 'is-open' : ''}`} data-cart-drawer aria-hidden={!open}>
      <div className="cart-drawer-backdrop" onClick={close}/>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
        <div className="cart-drawer-header"><div><span className="eyebrow">Manar Al Atabeh</span><h2 id="cart-drawer-title">السلة <small>({cartCount(items)})</small></h2></div><button ref={closeButtonRef} type="button" className="cart-drawer-close" onClick={close} aria-label={t('cart.close')}>×</button></div>
        {items.length === 0 ? <div className="cart-drawer-empty"><div className="cart-drawer-empty-icon"><Icon name="bag" size={30}/></div><h3>{t('cart.empty')}</h3><p>{t('cart.emptyText')}</p><Link prefetch={false} href="/shop" className="btn btn-primary" onClick={close}>{t('cart.shop')}</Link></div> : <>
          <div className="cart-drawer-lines">{items.map(item => {
            const lineTotal = (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0);
            const snapshot = item.productSnapshot;
            const productHref = item.productSlug ? `/product/${item.productSlug}` : '/shop';
            return <article className="cart-drawer-line" key={cartItemKey(item)}>
              {item.image ? <img src={item.image} alt="" className="cart-drawer-thumb"/> : <div className="cart-drawer-thumb cart-drawer-thumb-empty"><Icon name="bag" size={20}/></div>}
              <div className="cart-drawer-line-body"><div className="cart-drawer-line-top"><div><strong>{item.productName || 'سجادة'}</strong><span>{item.size ? `${t('cart.size')}: ${item.size}` : ''}{item.color ? ` · ${item.color}` : ''}</span></div><button type="button" className="cart-remove" onClick={() => removeItem(item)} aria-label={`${t('cart.remove')} ${item.productName || ''}`}>×</button></div><div className="cart-drawer-line-bottom"><div className="cart-drawer-qty"><button type="button" onClick={() => updateQuantity(item, -1)} disabled={Number(item.quantity) <= 1} aria-label={t('cart.decrease')}>−</button><span>{item.quantity}</span><button type="button" onClick={() => updateQuantity(item, 1)} disabled={Number(item.quantity) >= 10} aria-label={t('cart.increase')}>+</button></div><div className="cart-drawer-price">{item.compareAtTotal && <del>{money(Number(item.compareAtTotal) * Number(item.quantity))}</del>}<b>{money(lineTotal)}</b></div></div><div className="cart-drawer-line-links">{snapshot ? <BagSizeTrigger product={snapshot} initialVariantId={item.variantId} replaceItemKey={cartItemKey(item)} className="cart-change-size">{t('cart.changeSize')}</BagSizeTrigger> : <Link prefetch={false} href={productHref} onClick={close}>{t('cart.changeSize')}</Link>}<Link prefetch={false} href={productHref} onClick={close}>{t('cart.details')}</Link></div></div>
            </article>;
          })}</div>
          <div className="cart-shipping-progress"><div className="cart-shipping-label"><span>{remaining ? t('cart.freeShippingRemaining', { amount: Math.round(remaining) }) : t('cart.freeShippingReached')}</span><small>{t('cart.freeShipping')}</small></div><div className="cart-shipping-track"><span style={{ width: `${progress}%` }}/></div></div>
          <div className="cart-drawer-summary"><div><span>{t('cart.subtotal')}</span><b>{money(subtotal)}</b></div>{savings > 0 && <div className="cart-drawer-savings"><span>{t('cart.savings')}</span><b>−{money(savings)}</b></div>}<div className="cart-drawer-total"><span>{t('cart.total')}</span><strong>{money(subtotal)}</strong></div><Link prefetch={false} href="/checkout" className="cart-checkout-button" onClick={close}>{t('cart.checkout')} <Icon name="arrow" size={17}/></Link></div>
        </>}
      </aside>
    </div>,
    document.body
  );
}
